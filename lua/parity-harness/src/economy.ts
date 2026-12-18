// economy.ts — TS port of economy.lua. Pure functions, no natives.
export const LOG_PAY = 145;
export const SILVER_USDC_MICRO = 5000;

export function payForLogs(count: number): number {
  if (count <= 0) return 0;
  return count * LOG_PAY;
}

export function silverToUsdcMicro(silver: number): number {
  if (silver <= 0) return 0;
  return silver * SILVER_USDC_MICRO;
}

export function canAfford(balance: number, price: number): boolean {
  return balance >= price;
}

export function applyFee(amount: number, bps: number): number {
  if (amount <= 0 || bps <= 0) return amount;
  const fee = Math.floor((amount * bps) / 10000);
  return amount - fee;
}

export const economy = { payForLogs, silverToUsdcMicro, canAfford, applyFee };
