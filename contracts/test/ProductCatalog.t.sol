// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {Ownable} from "solady/auth/Ownable.sol";
import {CalgaryMarketplace} from "../src/CalgaryMarketplace.sol";
import {ProductCatalog} from "../src/ProductCatalog.sol";
import {SilverBase} from "./Silver.t.sol";
import {vm} from "./Vm.sol";

abstract contract CatalogBase is SilverBase {
    bytes32 constant NEW = keccak256("civic-ek9");
    ProductCatalog catalog;

    function setUp() public virtual override {
        super.setUp();
        catalog = new ProductCatalog(market);
        market.completeOwnershipHandover(address(catalog));
    }

    function add(bytes32 id, uint64 price, uint64 ceiling, uint32 stock, uint32 perPlayer) internal {
        (bytes32[] memory ids, ProductCatalog.Product[] memory p) = one(id, price, ceiling, stock, perPlayer);
        catalog.addProducts(ids, p);
    }

    function one(bytes32 id, uint64 price, uint64 ceiling, uint32 stock, uint32 perPlayer)
        internal
        pure
        returns (bytes32[] memory ids, ProductCatalog.Product[] memory p)
    {
        ids = new bytes32[](1);
        p = new ProductCatalog.Product[](1);
        ids[0] = id;
        p[0] = ProductCatalog.Product(price, ceiling, stock, perPlayer);
    }

    function addReverts(bytes memory err, bytes32 id, uint64 price, uint64 ceiling, uint32 stock) internal {
        (bytes32[] memory ids, ProductCatalog.Product[] memory p) = one(id, price, ceiling, stock, 1);
        vm.expectRevert(err);
        catalog.addProducts(ids, p);
    }

    function check(bytes32 id, uint64 price, uint32 stock, uint32 perPlayer) internal view {
        (uint64 a, uint32 b, uint32 c, bool active) = market.listings(id);
        assert(a == price && b == stock && c == perPlayer && active);
    }
}

contract ProductCatalogTest is CatalogBase {
    function test_AddThenBuyRestockAndReprice() public {
        add(NEW, 1_000, 4_000, 2, 1);
        check(NEW, 1_000, 2, 1);
        buyAs(ANA, NEW, 1);
        catalog.addStock(NEW, 5);
        check(NEW, 1_000, 6, 1);
        catalog.setPrice(NEW, 4_000);
        check(NEW, 4_000, 6, 1);
        buyAs(BEN, NEW, 1);
        check(NEW, 4_000, 5, 1);
    }

    function test_SoldOutProductCanBeRestocked() public {
        add(NEW, 1_000, 1_000, 1, 0);
        buyAs(ANA, NEW, 1);
        check(NEW, 1_000, 0, 0);
        addReverts(abi.encodeWithSelector(ProductCatalog.AlreadyAdded.selector, NEW), NEW, 9, 9, 9);
        catalog.addStock(NEW, 1);
        buyAs(ANA, NEW, 1);
    }

    function test_ListedProductsCannotBeOverwritten() public {
        // CAR was listed on the marketplace before the catalog took over
        addReverts(abi.encodeWithSelector(ProductCatalog.AlreadyAdded.selector, CAR), CAR, 1, 1, 1);
        vm.expectRevert(abi.encodeWithSelector(ProductCatalog.UnknownProduct.selector, CAR));
        catalog.setPrice(CAR, 1);
        add(NEW, 10, 10, 1, 1);
        addReverts(abi.encodeWithSelector(ProductCatalog.AlreadyAdded.selector, NEW), NEW, 1, 1, 1);
        check(CAR, 2_000, 15, 1);
        check(NEW, 10, 1, 1);
    }

    function test_SameProductTwiceInOneCallReverts() public {
        bytes32[] memory ids = new bytes32[](2);
        ProductCatalog.Product[] memory p = new ProductCatalog.Product[](2);
        ids[0] = ids[1] = NEW;
        p[0] = p[1] = ProductCatalog.Product(1, 1, 1, 1);
        vm.expectRevert(abi.encodeWithSelector(ProductCatalog.AlreadyAdded.selector, NEW));
        catalog.addProducts(ids, p);
    }

    function test_BadInputReverts() public {
        addReverts(abi.encodeWithSelector(ProductCatalog.ZeroPrice.selector), NEW, 0, 5, 1);
        addReverts(abi.encodeWithSelector(ProductCatalog.PriceAboveCeiling.selector), NEW, 6, 5, 1);
        addReverts(abi.encodeWithSelector(ProductCatalog.ZeroStock.selector), NEW, 5, 5, 0);
        (bytes32[] memory ids,) = one(NEW, 1, 1, 1, 1);
        vm.expectRevert(ProductCatalog.LengthMismatch.selector);
        catalog.addProducts(ids, new ProductCatalog.Product[](0));
        vm.expectRevert(abi.encodeWithSelector(ProductCatalog.UnknownProduct.selector, NEW));
        catalog.addStock(NEW, 1);
        add(NEW, 5, 5, type(uint32).max, 1);
        vm.expectRevert(ProductCatalog.ZeroPrice.selector);
        catalog.setPrice(NEW, 0);
        vm.expectRevert(ProductCatalog.PriceAboveCeiling.selector);
        catalog.setPrice(NEW, 6);
        vm.expectRevert(ProductCatalog.ZeroStock.selector);
        catalog.addStock(NEW, 0);
        vm.expectRevert(); // stock would overflow
        catalog.addStock(NEW, 1);
    }

    function test_NobodyCanGoAroundTheCatalog() public {
        // This test contract owned the marketplace and still owns the catalog
        assert(market.owner() == address(catalog) && catalog.owner() == address(this));
        bytes32[] memory ids = new bytes32[](1);
        ids[0] = CAR;
        vm.expectRevert(Ownable.Unauthorized.selector);
        market.setListings(ids, new CalgaryMarketplace.Listing[](1));
        vm.expectRevert(Ownable.Unauthorized.selector);
        market.setPaused(true);
        market.requestOwnershipHandover();
        vm.expectRevert(Ownable.Unauthorized.selector);
        market.completeOwnershipHandover(address(this));
    }

    function testFuzz_OnlyOwner(address caller) public {
        vm.assume(caller != address(this));
        (bytes32[] memory ids, ProductCatalog.Product[] memory p) = one(NEW, 1, 1, 1, 1);
        vm.prank(caller);
        vm.expectRevert(Ownable.Unauthorized.selector);
        catalog.addProducts(ids, p);
        vm.prank(caller);
        vm.expectRevert(Ownable.Unauthorized.selector);
        catalog.addStock(NEW, 1);
        vm.prank(caller);
        vm.expectRevert(Ownable.Unauthorized.selector);
        catalog.setPrice(NEW, 1);
        vm.prank(caller);
        vm.expectRevert(Ownable.Unauthorized.selector);
        catalog.setPaused(true);
    }

    function test_PauseStopsSalesAndRemovesNothing() public {
        add(NEW, 10, 10, 1, 1);
        catalog.setPaused(true);
        check(NEW, 10, 1, 1);
        vm.prank(ANA);
        vm.expectRevert(CalgaryMarketplace.Paused.selector);
        market.buy(NEW, 1, 1e6);
        catalog.setPaused(false);
        buyAs(ANA, NEW, 1);
    }

    function test_OwnershipIsTwoStepAndCannotBeDropped() public {
        vm.expectRevert(ProductCatalog.UseTwoStepHandover.selector);
        catalog.transferOwnership(ANA);
        vm.expectRevert(ProductCatalog.RenounceDisabled.selector);
        catalog.renounceOwnership();
        vm.prank(ANA);
        catalog.requestOwnershipHandover();
        catalog.completeOwnershipHandover(ANA);
        assert(catalog.owner() == ANA);
    }

    function test_ExpiredHandoverCanBeRequestedAgain() public {
        CalgaryMarketplace fresh = new CalgaryMarketplace(address(usdc), escrow);
        ProductCatalog c = new ProductCatalog(fresh);
        vm.warp(block.timestamp + 48 hours + 1);
        vm.expectRevert(Ownable.NoHandoverRequest.selector);
        fresh.completeOwnershipHandover(address(c));
        c.requestMarketplace();
        fresh.completeOwnershipHandover(address(c));
        assert(fresh.owner() == address(c));
    }

    function testFuzz_AddAndUpdate(bytes32 id, uint64 price, uint64 ceiling, uint32 stock, uint32 more, uint64 next)
        public
    {
        vm.assume(id != CAR);
        if (price > ceiling) (price, ceiling) = (ceiling, price);
        if (price == 0) price = 1;
        if (ceiling == 0) ceiling = 1;
        stock = stock / 2 + 1;
        more = more / 2 + 1;
        if (stock > type(uint32).max - more) --stock;
        add(id, price, ceiling, stock, 3);
        catalog.addStock(id, more);
        check(id, price, stock + more, 3);
        next = uint64(uint256(next) % ceiling) + 1;
        catalog.setPrice(id, next);
        check(id, next, stock + more, 3);
        check(CAR, 2_000, 15, 1);
    }
}

/// @dev Random owner and buyer actions. Failed calls are fine; what must hold is checked below.
contract CatalogHandler {
    ProductCatalog immutable catalog;
    CalgaryMarketplace immutable market;
    bytes32[] public ids;
    mapping(bytes32 => uint256) public supplied;
    mapping(bytes32 => uint256) public sold;
    mapping(bytes32 => uint32) public limit;

    constructor(ProductCatalog c) {
        catalog = c;
        market = c.marketplace();
        c.requestOwnershipHandover();
    }

    function count() external view returns (uint256) {
        return ids.length;
    }

    function add(uint8 name, uint64 price, uint64 ceiling, uint16 stock, uint32 perPlayer) external {
        bytes32[] memory one = new bytes32[](1);
        ProductCatalog.Product[] memory p = new ProductCatalog.Product[](1);
        one[0] = keccak256(abi.encode(name % 12));
        p[0] = ProductCatalog.Product(price % 1e6, ceiling % 1e6, stock, perPlayer);
        try catalog.addProducts(one, p) {
            assert(supplied[one[0]] == 0); // never a second time
            ids.push(one[0]);
            supplied[one[0]] = stock;
            limit[one[0]] = perPlayer;
        } catch {}
    }

    function restock(uint8 name, uint16 amount) external {
        bytes32 id = keccak256(abi.encode(name % 12));
        try catalog.addStock(id, amount) {
            supplied[id] += amount;
        } catch {}
    }

    function reprice(uint8 name, uint64 price) external {
        try catalog.setPrice(keccak256(abi.encode(name % 12)), price % 2e6) {} catch {}
    }

    function pause(bool value) external {
        catalog.setPaused(value);
    }

    function buy(uint8 name, uint8 quantity) external {
        bytes32 id = keccak256(abi.encode(name % 12));
        try market.buy(id, quantity, type(uint256).max) {
            sold[id] += quantity;
        } catch {}
    }
}

contract ProductCatalogInvariantTest is CatalogBase {
    CatalogHandler handler;

    function setUp() public override {
        super.setUp();
        handler = new CatalogHandler(catalog);
        catalog.completeOwnershipHandover(address(handler));
        usdc.mint(address(handler), 1e30);
        vm.prank(address(handler));
        usdc.approve(address(market), type(uint256).max);
    }

    function targetContracts() public view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function invariant_ProductsStayListedWithinTheirCeiling() public view {
        assert(market.owner() == address(catalog));
        check(CAR, 2_000, 15, 1);
        for (uint256 i; i < handler.count(); ++i) {
            bytes32 id = handler.ids(i);
            (uint64 price, uint32 stock, uint32 perPlayer, bool active) = market.listings(id);
            assert(active && price != 0 && price <= catalog.maxPriceSilver(id));
            assert(perPlayer == handler.limit(id));
            assert(stock + handler.sold(id) == handler.supplied(id));
        }
    }
}
