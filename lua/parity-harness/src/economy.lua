-- economy.lua — source of truth. Pure logic, no FiveM natives.
local Economy = {}

Economy.LOG_PAY = 145            -- $ per log, lumberMill
Economy.SILVER_USDC_MICRO = 5000 -- 1 Silver = $0.005 USDC = 5000 micro-USDC

function Economy.payForLogs(count)
  if count <= 0 then return 0 end
  return count * Economy.LOG_PAY
end

function Economy.silverToUsdcMicro(silver)
  if silver <= 0 then return 0 end
  return silver * Economy.SILVER_USDC_MICRO
end

function Economy.canAfford(balance, price)
  return balance >= price
end

-- fee in basis points, floored, never negative
function Economy.applyFee(amount, bps)
  if amount <= 0 or bps <= 0 then return amount end
  local fee = math.floor(amount * bps / 10000)
  return amount - fee
end

return Economy
