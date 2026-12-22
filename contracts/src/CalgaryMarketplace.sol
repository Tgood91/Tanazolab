// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {Ownable} from "solady/auth/Ownable.sol";
import {ReentrancyGuard} from "solady/utils/ReentrancyGuard.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";
import {SilverEscrow} from "./SilverEscrow.sol";
import {SilverPricer} from "./SilverPricer.sol";

/// @title CalgaryMarketplace
/// @notice Sells listed game items for USDC at the Silver peg. Every payment goes straight into the
///         escrow's revenue pot. This contract holds no USDC and has no way to pay any out.
/// @dev    The game server delivers the item when it sees `Purchased`. Items bought here must not be
///         resold for Silver in the game, or buying and cashing out becomes a way to buy Silver.
///         An item id is keccak256 of the game's id, e.g. keccak256("skyline-bnr34").
contract CalgaryMarketplace is Ownable, ReentrancyGuard {
    using SafeTransferLib for address;

    struct Listing {
        uint64 priceSilver;
        uint32 stock; // units left
        uint32 perPlayer; // most one player can ever buy here, zero = no limit
        bool active;
    }

    address public immutable usdc;
    SilverEscrow public immutable escrow;
    SilverPricer public immutable pricer;

    bool public paused;
    mapping(bytes32 itemId => Listing) public listings;
    mapping(address player => mapping(bytes32 itemId => uint256)) public bought;

    event Purchased(address indexed player, bytes32 indexed itemId, uint256 quantity, uint256 usdcMicro);
    event ListingSet(bytes32 indexed itemId, uint64 priceSilver, uint32 stock, uint32 perPlayer, bool active);
    event PausedSet(bool paused);

    error Paused();
    error WrongEscrow();
    error LengthMismatch();
    error ZeroPrice();
    error NotForSale();
    error ZeroQuantity();
    error OutOfStock();
    error PlayerLimit();
    error PriceAboveMaximum();
    error UseTwoStepHandover();
    error RenounceDisabled();

    constructor(address usdc_, SilverEscrow escrow_) {
        if (escrow_.usdc() != usdc_) revert WrongEscrow();
        usdc = usdc_;
        escrow = escrow_;
        pricer = escrow_.pricer();
        _initializeOwner(msg.sender);
    }

    /// @param maxUsdcMicro most the buyer agrees to pay, in case the price changes first
    function buy(bytes32 itemId, uint256 quantity, uint256 maxUsdcMicro) external nonReentrant {
        if (paused) revert Paused();
        Listing storage item = listings[itemId];
        if (!item.active) revert NotForSale();
        if (quantity == 0) revert ZeroQuantity();
        if (quantity > item.stock) revert OutOfStock();
        uint256 total = bought[msg.sender][itemId] + quantity;
        if (item.perPlayer != 0 && total > item.perPlayer) revert PlayerLimit();
        uint256 cost = pricer.toMicroUsdc(item.priceSilver * quantity);
        if (cost > maxUsdcMicro) revert PriceAboveMaximum();

        // Safe cast: quantity <= item.stock, which is a uint32.
        // forge-lint: disable-next-line(unsafe-typecast)
        item.stock -= uint32(quantity);
        bought[msg.sender][itemId] = total;
        emit Purchased(msg.sender, itemId, quantity, cost);

        usdc.safeTransferFrom(msg.sender, address(this), cost);
        usdc.safeApprove(address(escrow), cost);
        escrow.depositRevenue(cost);
    }

    /// @notice Add or replace listings. `stock` is the number left to sell from now on.
    function setListings(bytes32[] calldata itemIds, Listing[] calldata values) external onlyOwner {
        if (itemIds.length != values.length) revert LengthMismatch();
        for (uint256 i; i < itemIds.length; ++i) {
            Listing calldata v = values[i];
            if (v.active && v.priceSilver == 0) revert ZeroPrice();
            listings[itemIds[i]] = v;
            emit ListingSet(itemIds[i], v.priceSilver, v.stock, v.perPlayer, v.active);
        }
    }

    function setPaused(bool value) external onlyOwner {
        paused = value;
        emit PausedSet(value);
    }

    /// @dev Use requestOwnershipHandover from the new owner, then completeOwnershipHandover.
    function transferOwnership(address) public payable override {
        revert UseTwoStepHandover();
    }

    function renounceOwnership() public payable override {
        revert RenounceDisabled();
    }
}
