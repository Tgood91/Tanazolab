// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SilverCashOut} from "../src/SilverCashOut.sol";
import {vm} from "../test/Vm.sol";

/// @notice Base Sepolia only. Mainnet needs an audit and explicit approval first.
contract DeploySilverCashOut {
    address constant BASE_SEPOLIA_USDC = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;

    error BaseSepoliaOnly();
    error SeparateSignerRequired();

    function run() external returns (SilverCashOut cash) {
        if (block.chainid != 84532) revert BaseSepoliaOnly();
        address deployer = vm.envAddress("DEPLOYER");
        address owner = vm.envAddress("OWNER");
        address signer = vm.envAddress("SIGNER");
        // The signer key is hot on the game server; it must not also control the treasury.
        if (signer == owner || signer == deployer) revert SeparateSignerRequired();
        uint256 cap = vm.envOr("GLOBAL_DAILY_CAP_SILVER", 100_000);
        vm.startBroadcast(deployer);
        cash = new SilverCashOut(IERC20(BASE_SEPOLIA_USDC), owner, signer, cap);
        vm.stopBroadcast();
    }
}
