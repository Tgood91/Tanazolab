// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

import {CalgaryMarketplace} from "../src/CalgaryMarketplace.sol";
import {SilverEscrow} from "../src/SilverEscrow.sol";
import {SilverPricer} from "../src/SilverPricer.sol";
import {ICircleUSDC} from "./SilverCashOut.fork.t.sol";
import {vm} from "./Vm.sol";

/// @dev Real Circle USDC on forks of Base Sepolia and Base. Each is skipped unless its RPC URL is set.
contract SilverForkTest {
    function test_BuyThenCashOutWithRealUsdc() public {
        _buyThenCashOut("BASE_SEPOLIA_RPC_URL", ICircleUSDC(0x036CbD53842c5426634e7929541eC2318f3dCF7e));
    }

    function test_BuyThenCashOutWithRealMainnetUsdc() public {
        _buyThenCashOut("BASE_RPC_URL", ICircleUSDC(0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913));
    }

    function _buyThenCashOut(string memory rpcName, ICircleUSDC USDC) internal {
        string memory rpc = vm.envOr(rpcName, "");
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        SilverEscrow escrow = new SilverEscrow(address(USDC), vm.addr(0xA11CE), new SilverPricer());
        CalgaryMarketplace market = new CalgaryMarketplace(address(USDC), escrow);
        escrow.setRevenueDepositor(address(market));
        bytes32[] memory ids = new bytes32[](1);
        CalgaryMarketplace.Listing[] memory values = new CalgaryMarketplace.Listing[](1);
        values[0] = CalgaryMarketplace.Listing(2_000, 15, 1, true);
        market.setListings(ids, values);

        address player = address(0xCA16A9);
        vm.prank(USDC.masterMinter());
        USDC.configureMinter(address(this), 110e6);
        USDC.mint(address(escrow), 100e6);
        USDC.mint(player, 10e6);
        uint256 before = USDC.balanceOf(player);

        vm.prank(player);
        USDC.approve(address(market), 10e6);
        vm.prank(player);
        market.buy(0, 1, 10e6);
        assert(before - USDC.balanceOf(player) == 10e6 && escrow.revenueMicro() == 10e6);
        assert(escrow.reserveMicro() == 100e6);

        SilverEscrow.SilverClaim memory c =
            SilverEscrow.SilverClaim(player, 2_400, 12_000_000, 1, block.timestamp + 60);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(0xA11CE, escrow.hashClaim(c));
        escrow.claim(c, abi.encodePacked(r, s, v));
        assert(USDC.balanceOf(player) == before + 2e6 && escrow.reserveMicro() == 88e6);
    }
}
