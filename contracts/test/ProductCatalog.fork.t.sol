// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {CalgaryMarketplace} from "../src/CalgaryMarketplace.sol";
import {ProductCatalog} from "../src/ProductCatalog.sol";
import {vm} from "./Vm.sol";

/// @dev Takes over the live Base Sepolia marketplace on a fork. Skipped unless BASE_SEPOLIA_RPC_URL is set.
contract ProductCatalogForkTest {
    CalgaryMarketplace constant LIVE = CalgaryMarketplace(0x878F4561D3a49544E42e5216Dc6376d3c19D9398);

    function test_TakesOverTheLiveMarketplace() public {
        string memory rpc = vm.envOr("BASE_SEPOLIA_RPC_URL", "");
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        ProductCatalog catalog = new ProductCatalog(LIVE);
        if (LIVE.owner().code.length != 0) return; // already handed over
        vm.prank(LIVE.owner());
        LIVE.completeOwnershipHandover(address(catalog));

        bytes32 id = keccak256("fork-test-product");
        bytes32[] memory ids = new bytes32[](1);
        ProductCatalog.Product[] memory p = new ProductCatalog.Product[](1);
        ids[0] = id;
        p[0] = ProductCatalog.Product(1_000, 10_000, 5, 1);
        catalog.addProducts(ids, p);
        catalog.addStock(id, 10);
        (uint64 price, uint32 stock, uint32 perPlayer, bool active) = LIVE.listings(id);
        assert(price == 1_000 && stock == 15 && perPlayer == 1 && active);
    }
}
