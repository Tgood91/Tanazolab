// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {CalgaryMarketplace} from "../src/CalgaryMarketplace.sol";
import {ProductCatalog} from "../src/ProductCatalog.sol";
import {vm} from "../test/Vm.sol";

/// @notice Base Sepolia only. Mainnet needs an audit and explicit approval first.
/// DEPLOYER pays gas and becomes the catalog's owner. This does not hand over the marketplace: its owner
/// does that afterwards by calling completeOwnershipHandover(catalog) on it, which cannot be undone.
contract DeployProductCatalog {
    CalgaryMarketplace constant MARKETPLACE = CalgaryMarketplace(0x878F4561D3a49544E42e5216Dc6376d3c19D9398);

    error BaseSepoliaOnly();

    function run() external returns (ProductCatalog catalog) {
        if (block.chainid != 84532) revert BaseSepoliaOnly();
        vm.startBroadcast(vm.envAddress("DEPLOYER"));
        catalog = new ProductCatalog(MARKETPLACE);
        vm.stopBroadcast();
    }
}
