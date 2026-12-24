# contracts

Three contracts, all unaudited. Live on Base Sepolia, and on Base mainnet with cash-outs paused: `SilverPricer`, `SilverEscrow`, `CalgaryMarketplace`.
Solidity 0.8.26, 1,111 optimizer runs, Solady 0.1.27, GPL-3.0-or-later. `SilverCashOut` below is the earlier, simpler
cash-out contract. Deploy one or the other, not both.

| Contract | What it does |
|---|---|
| `SilverPricer` | The fixed peg: 1 Silver = 5,000 micro-USDC. No owner. |
| `SilverEscrow` | Holds USDC in two pots. The reserve pays signed player claims. Revenue is what the marketplace earned. Neither can spend the other. |
| `CalgaryMarketplace` | Sells listed items for USDC and sends every payment to the escrow's revenue pot. Holds nothing and cannot pay out. |

Limits: 20,000 Silver per player per UTC day (fixed) and 100,000 for everyone (the owner can change it). The owner can pause,
freeze a player, replace the signer, withdraw revenue, and withdraw the reserve only while paused.

**Two rules for the game server**

1. An item bought with USDC must not be resold for Silver. Otherwise buying and cashing out becomes a way to buy Silver.
2. The on-chain stock and the Silver shop's stock are separate counters. Split the 15 copies between them.

### Live on Base Sepolia

Deployed 2026-12-22. Source verified on Blockscout and Sourcify.

| Contract | Address |
|---|---|
| `SilverPricer` | [`0x2d06d3E421f987D55739c0F16Ace49ce61D4D43e`](https://base-sepolia.blockscout.com/address/0x2d06d3E421f987D55739c0F16Ace49ce61D4D43e?tab=contract) |
| `SilverEscrow` | [`0x77Ddf76EBC946Ac570701FcE04d73caD463afa3c`](https://base-sepolia.blockscout.com/address/0x77Ddf76EBC946Ac570701FcE04d73caD463afa3c?tab=contract) |
| `CalgaryMarketplace` | [`0x878F4561D3a49544E42e5216Dc6376d3c19D9398`](https://base-sepolia.blockscout.com/address/0x878F4561D3a49544E42e5216Dc6376d3c19D9398?tab=contract) |

### Live on Base mainnet

Deployed 2026-12-22. Unaudited, empty, cash-outs paused and nothing listed. Source is an exact match on Sourcify. Do not
send USDC to these until the checklist under "Deploy to Base mainnet" is done. The signer set at deployment is an everyday
wallet, so replace it with `setSigner` before unpausing.

| Contract | Address |
|---|---|
| `SilverPricer` | [`0x160fD2fB0ea5E8a16d0FD395b7D520B2fcC26D6f`](https://repo.sourcify.dev/8453/0x160fD2fB0ea5E8a16d0FD395b7D520B2fcC26D6f) |
| `SilverEscrow` | [`0xe24ADB72fA03ba54F1df0a70eC4153A45afcE9ba`](https://repo.sourcify.dev/8453/0xe24ADB72fA03ba54F1df0a70eC4153A45afcE9ba) |
| `CalgaryMarketplace` | [`0x1509505dB2D72225Abb8b747a4D5eA01fB4C2331`](https://repo.sourcify.dev/8453/0x1509505dB2D72225Abb8b747a4D5eA01fB4C2331) |

### Deploy to Base Sepolia

`SIGNER` is the game server's address. It must differ from `DEPLOYER`, which becomes the owner. The script refuses other
chains and the burned signer. Simulate first, then add `--account <name> --broadcast --verify`. Never put a key in env.

```bash
npm ci
DEPLOYER=<addr> SIGNER=<addr> \
  forge script script/DeploySilver.s.sol:DeploySilver --rpc-url https://sepolia.base.org
```

Or deploy from a wallet: open `deploy-page/index.html` in the wallet app's browser and confirm four transactions. The page
loads no outside scripts. After changing a contract, run `forge build && node deploy-page/build.mjs` to update it.

Afterwards send testnet USDC to the escrow for the reserve, and add items with `setListings`. Nothing is for sale until then.
The game server's testnet page does both from the owner's wallet.

### Try it: buy and cash out on Base Sepolia

In `calgary-gta/marketplace`, after `npm ci`:

1. Make a signer key outside the repo: `node new-signer.ts /safe/place/signer.key`. It prints the address. Never share or commit the file.
2. Start the server without cash-outs:
   ```bash
   export MARKETPLACE_SECRET=<32+ random characters, keep the same one> MARKETPLACE_LEDGER=/safe/place/ledger.jsonl
   export MARKET_CONTRACT=0x878F4561D3a49544E42e5216Dc6376d3c19D9398 MARKET_RPC_URL=https://sepolia.base.org
   node server.ts
   ```
   On a host with no disk, such as Render's free plan, set `DATABASE_URL` to a Postgres database (a free Neon
   project works) instead of `MARKETPLACE_LEDGER`. The ledger is then saved there and reloads after every restart.
   `MARKETPLACE_SECRET` must stay the same from then on, or the saved ledger won't load.
3. Open `http://localhost:4030/testnet` with the owner's wallet. List an item, add test USDC to the reserve, and set the signer.
4. Stop the server, add the lines below and start it again. It refuses to start if the escrow does not trust the key.
   ```bash
   export CASHOUT_CONTRACT=0x77Ddf76EBC946Ac570701FcE04d73caD463afa3c CASHOUT_RPC_URL=https://sepolia.base.org
   export CASHOUT_SIGNER_KEY_FILE=/safe/place/signer.key
   node server.ts
   ```
5. Buy the item, press "Get test Silver" (400, once per wallet), and cash out.

Keep the ledger file. Do not turn on cash-outs on a host that loses it, because every wallet could then take test Silver again.

### Deploy to Base mainnet

Unaudited: deploy empty and keep USDC out until an outside audit is done. `deploy-page/mainnet.html` is generated from
`index.html` by `build.mjs`, so both run the same code. It uses Circle's mainnet USDC
(`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) and asks for five transactions. The fifth pauses cash-outs. By default the
signer is an address nobody controls, so no claim can be signed.

Before opening it to players:

1. On Base Sepolia, buy an item and cash out Silver with the real game server.
2. Get an outside audit, and legal advice on paying players USDC for in-game Silver.
3. Create a signer key on the game server that is used for nothing else, then call `setSigner`.
4. Move ownership to a multisig (`requestOwnershipHandover`, then `completeOwnershipHandover`).
5. Set a low `setGlobalDailyCap`, fund a small reserve, add listings, then call `setPaused(false)`.

### Add-only products: `ProductCatalog`

Unaudited and not deployed yet. `ProductCatalog` takes over ownership of `CalgaryMarketplace`, so products can be added but
never removed.

| The owner can | Nobody can |
|---|---|
| Add new products | Remove, hide or overwrite a product |
| Add stock | Take stock away |
| Change a price, up to the ceiling set when the product was added | Go above that ceiling |
| Pause the whole store in an emergency | Change a product's per-player limit |

It is not upgradeable, because an upgrade could bring removal back. The handover is permanent, and so is every product id,
ceiling and player limit, so check them before adding. A sold-out product stays listed and can be restocked. Anything listed
before the handover stays as it was and cannot be changed. The escrow is separate: its owner could still stop sales by
changing the revenue depositor.

1. Deploy it from the marketplace owner's wallet with `deploy-page/catalog.html`, or simulate with
   `DEPLOYER=<addr> forge script script/DeployProductCatalog.s.sol:DeployProductCatalog --rpc-url https://sepolia.base.org`.
2. Verify the source and check the address.
3. Within 48 hours, the marketplace owner calls `completeOwnershipHandover(catalog)` on the marketplace (step 2 on the page).
   If the time runs out, call `requestMarketplace()` on the catalog and try again.

### Test

`forge test` runs every fuzz test 50,000 times. Set `BASE_RPC_URL` to also test against real mainnet USDC on a fork. For a quick pass: `FOUNDRY_FUZZ_RUNS=500 forge test`.

## SilverCashOut (earlier version, unaudited, Base Sepolia only)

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
