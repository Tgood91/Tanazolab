// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.26;

/// @title SilverPricer
/// @notice The fixed peg: 1 Silver = 5,000 micro-USDC ($0.005). No owner and nothing to change.
contract SilverPricer {
    uint256 public constant MICRO_USDC_PER_SILVER = 5_000;

    /// @dev Reverts on overflow.
    function toMicroUsdc(uint256 silver) external pure returns (uint256) {
        return silver * MICRO_USDC_PER_SILVER;
    }
}
