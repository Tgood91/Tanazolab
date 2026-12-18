-- run-lua.lua — Lua-side check. Run where lua exists: lua src/run-lua.lua
-- Prints results to eyeball/diff against golden/economy.json.
local Economy = dofile("src/economy.lua")
print("payForLogs(10) =", Economy.payForLogs(10))            -- golden: 1450
print("silverToUsdcMicro(1000) =", Economy.silverToUsdcMicro(1000)) -- golden: 5000000
print("canAfford(2199,2200) =", tostring(Economy.canAfford(2199, 2200))) -- golden: false
print("applyFee(10000,25) =", Economy.applyFee(10000, 25))   -- golden: 9975
