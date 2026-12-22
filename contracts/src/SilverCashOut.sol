// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title SilverCashOut
/// @notice Pays USDC for Silver the game server has already taken off a player's ledger.
///         1 Silver = 5,000 micro-USDC ($0.005). See calgary-gta/SILVER-SPEC.md.
/// @dev    The server signs a SilverClaim. Anyone may submit it, but the USDC only ever goes to
///         `claim.player`, so a relayer can pay gas and a front-runner gains nothing.
///         A claim that reverts (cap reached, paused, treasury empty) keeps its nonce and can be
///         retried until it expires.
///         The per-player cap does not contain a stolen signer key, which could name unlimited
///         players. `globalDailyCapSilver` does: it bounds the loss per UTC day until the owner
///         pauses or rotates the signer.
contract SilverCashOut is EIP712, Ownable2Step, Pausable {
    using SafeERC20 for IERC20;

    struct SilverClaim {
        address player;
        uint256 silverAmount; // whole Silver
        uint256 usdcMicro; // silverAmount * 5000
        uint256 nonce;
        uint256 expiry; // last valid unix second
    }

    bytes32 public constant SILVER_CLAIM_TYPEHASH =
        keccak256("SilverClaim(address player,uint256 silverAmount,uint256 usdcMicro,uint256 nonce,uint256 expiry)");
    uint256 public constant USDC_MICRO_PER_SILVER = 5000;
    uint256 public constant PLAYER_DAILY_CAP_SILVER = 20_000;

    IERC20 public immutable usdc;
    address public signer;
    uint256 public globalDailyCapSilver;

    mapping(address player => mapping(uint256 nonce => bool)) public nonceUsed;
    mapping(address player => mapping(uint256 day => uint256)) public playerSilverOnDay;
    mapping(uint256 day => uint256) public globalSilverOnDay;

    event CashedOut(address indexed player, uint256 indexed nonce, uint256 silverAmount, uint256 usdcMicro);
    event SignerUpdated(address indexed previousSigner, address indexed newSigner);
    event GlobalDailyCapUpdated(uint256 previousCap, uint256 newCap);
    event Withdrawn(address indexed to, uint256 usdcMicro);

    error ZeroAddress();
    error NotSixDecimals();
    error ClaimExpired();
    error ZeroAmount();
    error PegMismatch();
    error NonceAlreadyUsed();
    error InvalidSigner();
    error PlayerDailyCapExceeded();
    error GlobalDailyCapExceeded();
    error RenounceDisabled();

    constructor(IERC20 usdc_, address owner_, address signer_, uint256 globalDailyCapSilver_)
        EIP712("SilverCashOut", "1")
        Ownable(owner_)
    {
        if (address(usdc_) == address(0) || signer_ == address(0)) revert ZeroAddress();
        if (IERC20Metadata(address(usdc_)).decimals() != 6) revert NotSixDecimals();
        usdc = usdc_;
        signer = signer_;
        globalDailyCapSilver = globalDailyCapSilver_;
        emit SignerUpdated(address(0), signer_);
        emit GlobalDailyCapUpdated(0, globalDailyCapSilver_);
    }

    /// @notice Redeem one server-signed claim. The USDC goes to `claim_.player`, whoever calls.
    function claim(SilverClaim calldata claim_, bytes calldata signature) external whenNotPaused {
        if (block.timestamp > claim_.expiry) revert ClaimExpired();
        if (claim_.silverAmount == 0) revert ZeroAmount();
        // Checked before the multiplication and additions below, so none of them can overflow.
        if (claim_.silverAmount > PLAYER_DAILY_CAP_SILVER) revert PlayerDailyCapExceeded();
        if (claim_.usdcMicro != claim_.silverAmount * USDC_MICRO_PER_SILVER) revert PegMismatch();
        if (nonceUsed[claim_.player][claim_.nonce]) revert NonceAlreadyUsed();
        if (ECDSA.recover(hashClaim(claim_), signature) != signer) revert InvalidSigner();

        uint256 day = block.timestamp / 1 days;
        uint256 playerTotal = playerSilverOnDay[claim_.player][day] + claim_.silverAmount;
        if (playerTotal > PLAYER_DAILY_CAP_SILVER) revert PlayerDailyCapExceeded();
        uint256 globalTotal = globalSilverOnDay[day] + claim_.silverAmount;
        if (globalTotal > globalDailyCapSilver) revert GlobalDailyCapExceeded();

        nonceUsed[claim_.player][claim_.nonce] = true;
        playerSilverOnDay[claim_.player][day] = playerTotal;
        globalSilverOnDay[day] = globalTotal;
        emit CashedOut(claim_.player, claim_.nonce, claim_.silverAmount, claim_.usdcMicro);
        usdc.safeTransfer(claim_.player, claim_.usdcMicro);
    }

    /// @notice The EIP-712 digest the server signs.
    function hashClaim(SilverClaim calldata claim_) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    SILVER_CLAIM_TYPEHASH,
                    claim_.player,
                    claim_.silverAmount,
                    claim_.usdcMicro,
                    claim_.nonce,
                    claim_.expiry
                )
            )
        );
    }

    /// @notice Replace the signer. Every unredeemed claim from the old signer stops working.
    function setSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert ZeroAddress();
        emit SignerUpdated(signer, newSigner);
        signer = newSigner;
    }

    function setGlobalDailyCap(uint256 newCapSilver) external onlyOwner {
        emit GlobalDailyCapUpdated(globalDailyCapSilver, newCapSilver);
        globalDailyCapSilver = newCapSilver;
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Pull treasury USDC back out. Works while paused, so funds can be rescued.
    function withdraw(address to, uint256 usdcMicro) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        emit Withdrawn(to, usdcMicro);
        usdc.safeTransfer(to, usdcMicro);
    }

    /// @dev Without an owner nobody could pause, rotate the signer or recover the treasury.
    function renounceOwnership() public pure override {
        revert RenounceDisabled();
    }
}
