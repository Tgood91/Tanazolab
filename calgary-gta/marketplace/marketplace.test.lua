local Marketplace = dofile("calgary-gta/marketplace/marketplace.lua")

local catalog = {
    { model = "panto", name = "Benefactor Panto", class = "compacts" },
    { model = "sultan", name = "Karin Sultan", class = "sports" },
    { id = "teflon-calgary-arms", name = "Teflon Armour", category = "armor", vendor = "Calgary Arms", price = 2400 },
    { id = "teflon-underground", name = "Teflon Armour", category = "armor", vendor = "Underground Arms Broker", price = 2200 },
    { id = "stampede-3030", name = "Stampede 3030", category = "weapons", price = 4403, available = false, status = "draft" }
}

local function assertEqual(actual, expected, message)
    if actual ~= expected then
        error((message or "assertion failed") .. ": expected " .. tostring(expected) .. ", got " .. tostring(actual))
    end
end

local vehiclesPage = Marketplace.pageCatalog(catalog, { category = "vehicles", page = 2, pageSize = 1 })
assertEqual(vehiclesPage.ok, true, "vehicle catalog page should succeed")
assertEqual(vehiclesPage.items[1].model, "sultan", "vehicle page should retain catalog order")
assertEqual(vehiclesPage.total, 2, "vehicle count")

local searchPage = Marketplace.pageCatalog(catalog, { search = "  UNDERGROUND arms  ", pageSize = 5 })
assertEqual(searchPage.total, 1, "search should be case-insensitive and match vendor")
assertEqual(searchPage.items[1].id, "teflon-underground", "search result")

local unavailable = Marketplace.quotePurchase(5000, catalog[5], 1)
assertEqual(unavailable.reason, "not_available", "draft inventory cannot be purchased")

local purchased = Marketplace.quotePurchase(10000, catalog[3], 2)
assertEqual(purchased.total, 4800, "purchase total")
assertEqual(purchased.balanceAfter, 5200, "purchase balance")

local sale = Marketplace.quoteSale(0, catalog[3], 1, 1)
assertEqual(sale.total, 2400, "sale quote uses listed whole-Silver price")
assertEqual(sale.ownedAfter, 0, "sale inventory")

print("marketplace Lua tests passed")
