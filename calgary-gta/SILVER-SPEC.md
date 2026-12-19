# Silver — Calgary GTA economy spec (2026-12-19)
1 Silver = 1 in-game $ = $0.005 USDC = 5000 micro-USDC. Whole numbers only.
Model: OFF-CHAIN LEDGER, ON-CHAIN SETTLEMENT. No freely tradeable Silver token.
Server is source of truth; client balance is display only.

## Ledger entry (append-only, balance = sum of entries)
{ player, deltaSilver, reason, idempotencyKey, nonce, timestamp, hmac }
Replay rejected by nonce/idempotencyKey. Double-tap != double charge/item.

## Guardrails
Server computes price/stock/damage/balance. Daily earn + cash-out caps.
Per-vendor rate limits, sizing gates, anomaly freeze. Audit log rebuildable.
Broker (black market) = in-game cash vendor only, no real-world settlement.
Base Sepolia first; nothing mainnet/broadcast without Tanaz explicit approval.

## EIP-712 cash-out claim (server-signed, contract never trusts client amount)
```solidity
struct SilverClaim {
    address player;
    uint256 silverAmount;   // whole Silver
    uint256 usdcMicro;      // silverAmount * 5000
    uint256 nonce;
    uint256 expiry;
}
// typehash: keccak256("SilverClaim(address player,uint256 silverAmount,uint256 usdcMicro,uint256 nonce,uint256 expiry)")
// Contract: verify signer == server signer, nonce unused, not expired,
// usdcMicro == silverAmount * 5000, daily cap, then pay USDC + mark nonce used.
```
```ts
export const SILVER = { pegMicroUsdc: 5000, dailyEarnCap: 50000, dailyCashOutCapSilver: 20000 } as const;
export function silverToUsdcMicro(silver: number): number {
  if (!Number.isInteger(silver) || silver < 0) throw new Error("whole Silver only");
  return silver * SILVER.pegMicroUsdc;
}
```
```lua
Silver = { pegMicroUsdc = 5000, dailyEarnCap = 50000, dailyCashOutCapSilver = 20000 }
function silverToUsdcMicro(silver)
  assert(silver >= 0 and silver == math.floor(silver), "whole Silver only")
  return silver * Silver.pegMicroUsdc
end
```
Golden JSON: 0->0, 1->5000, 2400->12000000 (Teflon), negative->error.
Later on-chain Silver only if needed: ERC-20 mint/burn signer-only, pausable,
vendor whitelist transfers, max supply, admin timelock. Gameplay stays off-chain.
