# contracts

## SilverCashOut (unaudited, Base Sepolia only)

Pays USDC for Silver, following `calgary-gta/SILVER-SPEC.md`. The game server signs a `SilverClaim`; anyone can submit it,
and the USDC always goes to the player named in it.

| Rule | Value |
|---|---|
| Rate | 1 Silver = 5,000 micro-USDC |
| Player cap | 20,000 Silver ($100) per UTC day, fixed |
| Global cap | 100,000 Silver ($500) per UTC day by default, owner can change it |
| Owner can | pause, change signer, set global cap, withdraw USDC |

The global cap is the most a stolen signer key can drain per UTC day before the owner pauses.

### Test

```bash
cd contracts
npm ci
forge test
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org forge test   # also runs against real testnet USDC
```

### Deploy to Base Sepolia

Simulate first, then add `--account <name> --broadcast --verify`. Never put a private key in env.
`SIGNER` is the game server's key and must differ from `OWNER` and `DEPLOYER`.

```bash
DEPLOYER=<addr> OWNER=<addr> SIGNER=<addr> \
  forge script script/DeploySilverCashOut.s.sol:DeploySilverCashOut --rpc-url https://sepolia.base.org
```

The script refuses every other chain. Afterwards, send testnet USDC (`0x036CbD53842c5426634e7929541eC2318f3dCF7e`) to the contract.

### Rules for the server

Built in `calgary-gta/marketplace/cashout.ts`:

1. Take the Silver off the ledger **before** signing, in one entry that records the nonce.
2. Never reuse a nonce for the same player.
3. Refund only when a finalized block is past `expiry` and `nonceUsed(player, nonce)` is still false in that block.
   Refunding earlier lets a player keep both the Silver and the USDC.
