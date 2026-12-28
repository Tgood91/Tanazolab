#!/usr/bin/env bash
# start-local.sh: run the marketplace server on your own PC for free (Git Bash on Windows, macOS or Linux).
#
#   bash calgary-gta/start-local.sh             shop and Silver ledger only, nothing on-chain
#   bash calgary-gta/start-local.sh --testnet   also the Base Sepolia shop at /testnet, read-only,
#                                               so the local game (http://localhost:3000) can sign wallets in
#
# The Silver ledger and its secret live in ~/.calgary-gta, outside the repo, so they can never be committed.
# Keep that folder: the ledger only opens with the secret it was written with.
# Cash-outs stay off, and the server never connects to a remote database or uses a signer key.
set -euo pipefail
cd "$(dirname "$0")"

node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=18)?0:1)' 2>/dev/null || {
  echo "The marketplace needs Node.js 22.18 or newer (found: $(node -v 2>/dev/null || echo none)). Get it from nodejs.org." >&2
  exit 1
}

testnet=no
for arg in "$@"; do
  case "$arg" in
    --testnet) testnet=yes ;;
    -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 1 ;;
  esac
done

home_dir="${CALGARY_GTA_HOME:-$HOME/.calgary-gta}"
mkdir -p "$home_dir"
if [ ! -s "$home_dir/secret" ]; then
  node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("hex"))' > "$home_dir/secret"
  chmod 600 "$home_dir/secret" 2>/dev/null || true
  echo "Made a new ledger secret in $home_dir/secret. Keep it with the ledger."
fi

if [ ! -d marketplace/node_modules ]; then
  echo "Installing the marketplace's packages (first run only)..."
  (cd marketplace && npm ci --no-audit --no-fund --loglevel=error)
fi

# Settings from the live server must not leak into a local run, even if this shell has them.
unset DATABASE_URL CASHOUT_CONTRACT CASHOUT_RPC_URL CASHOUT_SIGNER_KEY CASHOUT_SIGNER_KEY_FILE \
      MARKET_CONTRACT MARKET_RPC_URL GAME_ORIGIN
export MARKETPLACE_SECRET="$(cat "$home_dir/secret")"
export MARKETPLACE_LEDGER="$home_dir/ledger.jsonl"
export HOST="${HOST:-127.0.0.1}" PORT="${PORT:-4030}"
if [ "$testnet" = yes ]; then
  # Public values only: the Base Sepolia marketplace contract and Base's public RPC. Reading, never sending.
  export MARKET_CONTRACT=0x878F4561D3a49544E42e5216Dc6376d3c19D9398
  export MARKET_RPC_URL=https://sepolia.base.org
  export GAME_ORIGIN="${GAME_ORIGIN_LOCAL:-http://localhost:3000}"
fi

echo "Ledger: $MARKETPLACE_LEDGER"
echo "Health: http://localhost:$PORT/healthz    Shop: http://localhost:$PORT/"
[ "$testnet" = yes ] && echo "Testnet shop: http://localhost:$PORT/testnet (read-only, Base Sepolia)"
exec node marketplace/server.ts
