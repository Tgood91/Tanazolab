// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {Ownable} from "solady/auth/Ownable.sol";
import {CalgaryMarketplace} from "./CalgaryMarketplace.sol";

/// @title ProductCatalog
/// @notice Owns CalgaryMarketplace so that products can be added and restocked, but never removed.
///         A product's price can move, but never above the ceiling fixed when it was added, so it
///         cannot be priced out of reach either. Its per-player limit never changes.
/// @dev    Deliberately not upgradeable: an upgrade could bring removal back. There is no way to hand
///         the marketplace on, so giving it to this contract is permanent.
///         The owner can still pause the whole store in an emergency. A pause removes nothing.
contract ProductCatalog is Ownable {
    struct Product {
        uint64 priceSilver;
        uint64 maxPriceSilver; // the price can never go above this
        uint32 stock;
        uint32 perPlayer; // zero = no limit
    }

    CalgaryMarketplace public immutable marketplace;

    /// @notice Price ceiling of each product added here. Zero means it was not added here.
    mapping(bytes32 itemId => uint64) public maxPriceSilver;

    event ProductAdded(
        bytes32 indexed itemId, uint64 priceSilver, uint64 maxPriceSilver, uint32 stock, uint32 perPlayer
    );
    event StockAdded(bytes32 indexed itemId, uint32 added, uint32 stock);
    event PriceSet(bytes32 indexed itemId, uint64 priceSilver);

    error LengthMismatch();
    error AlreadyAdded(bytes32 itemId);
    error UnknownProduct(bytes32 itemId);
    error ZeroPrice();
    error PriceAboveCeiling();
    error ZeroStock();
    error UseTwoStepHandover();
    error RenounceDisabled();

    constructor(CalgaryMarketplace marketplace_) {
        marketplace = marketplace_;
        _initializeOwner(msg.sender);
        marketplace_.requestOwnershipHandover();
    }

    /// @notice Asks for the marketplace again if the first request (48 hours) ran out. The marketplace's
    ///         owner still has to accept with completeOwnershipHandover, so anyone may call this.
    function requestMarketplace() external {
        marketplace.requestOwnershipHandover();
    }

    /// @notice Add new products. One that is already listed is refused, never overwritten.
    function addProducts(bytes32[] calldata itemIds, Product[] calldata products) external onlyOwner {
        uint256 n = itemIds.length;
        if (n != products.length) revert LengthMismatch();
        CalgaryMarketplace.Listing[] memory values = new CalgaryMarketplace.Listing[](n);
        for (uint256 i; i < n; ++i) {
            bytes32 id = itemIds[i];
            Product calldata p = products[i];
            (uint64 listedPrice,,,) = marketplace.listings(id);
            if (maxPriceSilver[id] != 0 || listedPrice != 0) revert AlreadyAdded(id);
            if (p.priceSilver == 0) revert ZeroPrice();
            if (p.priceSilver > p.maxPriceSilver) revert PriceAboveCeiling();
            if (p.stock == 0) revert ZeroStock();
            maxPriceSilver[id] = p.maxPriceSilver;
            values[i] = CalgaryMarketplace.Listing(p.priceSilver, p.stock, p.perPlayer, true);
            emit ProductAdded(id, p.priceSilver, p.maxPriceSilver, p.stock, p.perPlayer);
        }
        marketplace.setListings(itemIds, values);
    }

    /// @notice Put more units of a product on sale.
    function addStock(bytes32 itemId, uint32 amount) external onlyOwner {
        if (amount == 0) revert ZeroStock();
        CalgaryMarketplace.Listing memory item = _product(itemId);
        item.stock += amount;
        _update(itemId, item);
        emit StockAdded(itemId, amount, item.stock);
    }

    /// @notice Change a price, up to the ceiling fixed when the product was added.
    function setPrice(bytes32 itemId, uint64 priceSilver) external onlyOwner {
        if (priceSilver == 0) revert ZeroPrice();
        CalgaryMarketplace.Listing memory item = _product(itemId);
        if (priceSilver > maxPriceSilver[itemId]) revert PriceAboveCeiling();
        item.priceSilver = priceSilver;
        _update(itemId, item);
        emit PriceSet(itemId, priceSilver);
    }

    /// @notice Emergency stop for the whole store.
    function setPaused(bool value) external onlyOwner {
        marketplace.setPaused(value);
    }

    /// @dev Use requestOwnershipHandover from the new owner, then completeOwnershipHandover.
    function transferOwnership(address) public payable override {
        revert UseTwoStepHandover();
    }

    function renounceOwnership() public payable override {
        revert RenounceDisabled();
    }

    function _product(bytes32 itemId) internal view returns (CalgaryMarketplace.Listing memory item) {
        if (maxPriceSilver[itemId] == 0) revert UnknownProduct(itemId);
        (item.priceSilver, item.stock, item.perPlayer, item.active) = marketplace.listings(itemId);
    }

    function _update(bytes32 itemId, CalgaryMarketplace.Listing memory item) internal {
        bytes32[] memory ids = new bytes32[](1);
        CalgaryMarketplace.Listing[] memory values = new CalgaryMarketplace.Listing[](1);
        ids[0] = itemId;
        values[0] = item;
        marketplace.setListings(ids, values);
    }
}
