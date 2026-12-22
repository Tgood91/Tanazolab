// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {Ownable} from "solady/auth/Ownable.sol";
import {ECDSA} from "solady/utils/ECDSA.sol";
import {EIP712} from "solady/utils/EIP712.sol";
import {ReentrancyGuard} from "solady/utils/ReentrancyGuard.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";
import {SilverPricer} from "./SilverPricer.sol";

interface IDecimals {
    function decimals() external view returns (uint8);
}

/// @title SilverEscrow
/// @notice Holds two separate pots of USDC. The reserve pays players for Silver the game server has
///         already taken off its ledger. Revenue is what the marketplace earned. Neither can spend the
///         other.
/// @dev    Every payout needs a claim signed by the game server, so a broken marketplace cannot drain
///         the reserve. Anyone may submit a claim; the USDC only ever goes to `claim.player`.
///         Reserve = USDC balance - revenue, so the reserve is funded by a plain USDC transfer.
///         A stolen signer key can name unlimited players: only `globalDailyCapSilver` limits that loss.
contract SilverEscrow is EIP712, Ownable, ReentrancyGuard {
    using SafeTransferLib for address;

    struct SilverClaim {
        address player;
        uint256 silverAmount; // whole Silver
        uint256 usdcMicro; // silverAmount * 5000
        uint256 nonce;
        uint256 expiry; // last valid unix second
    }

    bytes32 public constant SILVER_CLAIM_TYPEHASH =
        keccak256("SilverClaim(address player,uint256 silverAmount,uint256 usdcMicro,uint256 nonce,uint256 expiry)");
    uint256 public constant PLAYER_DAILY_CAP_SILVER = 20_000;

    address public immutable usdc;
    SilverPricer public immutable pricer;

    address public signer;
    address public revenueDepositor;
    bool public paused;
    uint256 public globalDailyCapSilver = 100_000;
    uint256 public revenueMicro;

    mapping(address player => bool) public frozen;
    mapping(address player => mapping(uint256 nonce => bool)) public nonceUsed;
    mapping(address player => mapping(uint256 day => uint256)) public playerSilverOnDay;
    mapping(uint256 day => uint256) public globalSilverOnDay;

    event CashedOut(address indexed player, uint256 indexed nonce, uint256 silverAmount, uint256 usdcMicro);
    event RevenueDeposited(address indexed from, uint256 usdcMicro);
    event RevenueWithdrawn(address indexed to, uint256 usdcMicro);
    event ReserveWithdrawn(address indexed to, uint256 usdcMicro);
    event SignerUpdated(address indexed signer);
    event RevenueDepositorUpdated(address indexed depositor);
    event GlobalDailyCapUpdated(uint256 capSilver);
    event PausedSet(bool paused);
    event FrozenSet(address indexed player, bool frozen);

    error ZeroAddress();
    error NotSixDecimals();
    error SignerMustDiffer();
    error Paused();
    error NotPaused();
    error PlayerFrozen();
    error ClaimExpired();
    error ZeroAmount();
    error PlayerDailyCapExceeded();
    error GlobalDailyCapExceeded();
    error PegMismatch();
    error NonceAlreadyUsed();
    error InvalidSigner();
    error InsufficientReserve();
    error InsufficientRevenue();
    error OnlyRevenueDepositor();
    error UseTwoStepHandover();
    error RenounceDisabled();

    constructor(address usdc_, address signer_, SilverPricer pricer_) {
        if (IDecimals(usdc_).decimals() != 6) revert NotSixDecimals();
        if (address(pricer_).code.length == 0) revert ZeroAddress();
        usdc = usdc_;
        pricer = pricer_;
        _initializeOwner(msg.sender);
        _setSigner(signer_);
    }

    // ------------------------------------------------------------- players

    /// @notice Redeem one server-signed claim. A claim that reverts can be retried until it expires.
    function claim(SilverClaim calldata c, bytes calldata signature) external nonReentrant {
        if (paused) revert Paused();
        if (frozen[c.player]) revert PlayerFrozen();
        if (block.timestamp > c.expiry) revert ClaimExpired();
        if (c.silverAmount == 0) revert ZeroAmount();
        // Checked first, so nothing below can overflow.
        if (c.silverAmount > PLAYER_DAILY_CAP_SILVER) revert PlayerDailyCapExceeded();
        if (c.usdcMicro != pricer.toMicroUsdc(c.silverAmount)) revert PegMismatch();
        if (nonceUsed[c.player][c.nonce]) revert NonceAlreadyUsed();
        if (ECDSA.recoverCalldata(hashClaim(c), signature) != signer) revert InvalidSigner();

        uint256 day = block.timestamp / 1 days;
        uint256 playerTotal = playerSilverOnDay[c.player][day] + c.silverAmount;
        if (playerTotal > PLAYER_DAILY_CAP_SILVER) revert PlayerDailyCapExceeded();
        uint256 globalTotal = globalSilverOnDay[day] + c.silverAmount;
        if (globalTotal > globalDailyCapSilver) revert GlobalDailyCapExceeded();
        if (c.usdcMicro > reserveMicro()) revert InsufficientReserve();

        nonceUsed[c.player][c.nonce] = true;
        playerSilverOnDay[c.player][day] = playerTotal;
        globalSilverOnDay[day] = globalTotal;
        emit CashedOut(c.player, c.nonce, c.silverAmount, c.usdcMicro);
        usdc.safeTransfer(c.player, c.usdcMicro);
    }

    /// @notice USDC set aside for player payouts.
    function reserveMicro() public view returns (uint256) {
        return usdc.balanceOf(address(this)) - revenueMicro;
    }

    /// @notice The EIP-712 digest the server signs.
    function hashClaim(SilverClaim calldata c) public view returns (bytes32) {
        return _hashTypedData(
            keccak256(abi.encode(SILVER_CLAIM_TYPEHASH, c.player, c.silverAmount, c.usdcMicro, c.nonce, c.expiry))
        );
    }

    // --------------------------------------------------------- marketplace

    /// @notice Pull sale proceeds from the marketplace. This is all the marketplace can do here.
    function depositRevenue(uint256 usdcMicro) external nonReentrant {
        if (msg.sender != revenueDepositor) revert OnlyRevenueDepositor();
        revenueMicro += usdcMicro;
        emit RevenueDeposited(msg.sender, usdcMicro);
        usdc.safeTransferFrom(msg.sender, address(this), usdcMicro);
    }

    // --------------------------------------------------------------- owner

    function withdrawRevenue(address to, uint256 usdcMicro) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (usdcMicro > revenueMicro) revert InsufficientRevenue();
        revenueMicro -= usdcMicro;
        emit RevenueWithdrawn(to, usdcMicro);
        usdc.safeTransfer(to, usdcMicro);
    }

    /// @notice Take back reserve USDC. Only while paused, so players can see payouts have stopped.
    function withdrawReserve(address to, uint256 usdcMicro) external onlyOwner nonReentrant {
        if (!paused) revert NotPaused();
        if (to == address(0)) revert ZeroAddress();
        if (usdcMicro > reserveMicro()) revert InsufficientReserve();
        emit ReserveWithdrawn(to, usdcMicro);
        usdc.safeTransfer(to, usdcMicro);
    }

    /// @notice Replace the server key. Every unredeemed claim from the old one stops working.
    function setSigner(address newSigner) external onlyOwner {
        _setSigner(newSigner);
    }

    function setRevenueDepositor(address depositor) external onlyOwner {
        revenueDepositor = depositor;
        emit RevenueDepositorUpdated(depositor);
    }

    function setGlobalDailyCap(uint256 capSilver) external onlyOwner {
        globalDailyCapSilver = capSilver;
        emit GlobalDailyCapUpdated(capSilver);
    }

    function setPaused(bool value) external onlyOwner {
        paused = value;
        emit PausedSet(value);
    }

    /// @notice Block payouts to one player, e.g. while an account is investigated.
    function setFrozen(address player, bool value) external onlyOwner {
        frozen[player] = value;
        emit FrozenSet(player, value);
    }

    /// @dev One mistyped address would lose the contract. Use requestOwnershipHandover from the new
    ///      owner, then completeOwnershipHandover.
    function transferOwnership(address) public payable override {
        revert UseTwoStepHandover();
    }

    /// @dev Without an owner nobody could pause, replace the signer or recover USDC.
    function renounceOwnership() public payable override {
        revert RenounceDisabled();
    }

    function _setSigner(address newSigner) private {
        if (newSigner == address(0)) revert ZeroAddress();
        // The signer key sits on the game server; it must not also control the USDC.
        if (newSigner == owner()) revert SignerMustDiffer();
        signer = newSigner;
        emit SignerUpdated(newSigner);
    }

    function _domainNameAndVersion() internal pure override returns (string memory, string memory) {
        return ("SilverEscrow", "1");
    }
}
