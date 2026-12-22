// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {CalgaryMarketplace} from "../src/CalgaryMarketplace.sol";
import {SilverEscrow} from "../src/SilverEscrow.sol";
import {SilverPricer} from "../src/SilverPricer.sol";
import {vm} from "../test/Vm.sol";

/// @notice Base Sepolia only. Mainnet needs an audit and explicit approval first.
/// DEPLOYER pays gas and becomes the owner. SIGNER is the game server's address.
contract DeploySilver {
    address constant BASE_SEPOLIA_USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    address constant BURNED_SIGNER = 0x4342bBb4FA142f2D5E7Fd02e7cFAc9FaF19B9BdE;

    error BaseSepoliaOnly();
    error SeparateSignerRequired();
    error BurnedSigner();

    function run() external returns (SilverPricer pricer, SilverEscrow escrow, CalgaryMarketplace market) {
        if (block.chainid != 84532) revert BaseSepoliaOnly();
        address deployer = vm.envAddress("DEPLOYER");
        address signer = vm.envAddress("SIGNER");
        if (signer == deployer) revert SeparateSignerRequired();
        if (signer == BURNED_SIGNER) revert BurnedSigner();

        vm.startBroadcast(deployer);
        pricer = new SilverPricer();
        escrow = new SilverEscrow(BASE_SEPOLIA_USDC, signer, pricer);
        market = new CalgaryMarketplace(BASE_SEPOLIA_USDC, escrow);
        escrow.setRevenueDepositor(address(market));
        vm.stopBroadcast();
    }
}
