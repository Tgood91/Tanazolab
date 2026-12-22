// new-signer.ts — makes the key that signs cash-outs. Prints only its public address.
//   node new-signer.ts /safe/place/signer.key
// Use it for nothing else, and never commit, paste or upload the file.
import { writeFileSync } from "node:fs";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node new-signer.ts /safe/place/signer.key");
  process.exit(1);
}
const key = generatePrivateKey();
writeFileSync(file, key + "\n", { mode: 0o600, flag: "wx" }); // wx: never replaces an existing key
console.log(`signer address: ${privateKeyToAccount(key).address}`);
