// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SilverCashOut} from "../src/SilverCashOut.sol";
import {vm} from "./Vm.sol";

interface ICircleUSDC is IERC20 {
    function masterMinter() external view returns (address);
    function configureMinter(address minter, uint256 allowance) external returns (bool);
    function mint(address to, uint256 amount) external returns (bool);
}

/// @dev Real Circle USDC on a Base Sepolia fork. Skipped unless BASE_SEPOLIA_RPC_URL is set.
contract SilverCashOutForkTest {
    ICircleUSDC constant USDC = ICircleUSDC(0x036CbD53842c5426634e7929541eC2318f3dCF7e);

    function test_PaysRealUsdc() public {
        string memory rpc = vm.envOr("BASE_SEPOLIA_RPC_URL", "");
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        SilverCashOut cash = new SilverCashOut(USDC, address(this), vm.addr(0xA11CE), 100_000);
        vm.prank(USDC.masterMinter());
        USDC.configureMinter(address(this), 100e6);
        USDC.mint(address(cash), 100e6);

        address player = address(0xCA16A9);
        uint256 before = USDC.balanceOf(player);
        SilverCashOut.SilverClaim memory c =
            SilverCashOut.SilverClaim(player, 2400, 12_000_000, 1, block.timestamp + 60);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(0xA11CE, cash.hashClaim(c));
        cash.claim(c, abi.encodePacked(r, s, v));
        assert(USDC.balanceOf(player) - before == 12_000_000);
    }
}
