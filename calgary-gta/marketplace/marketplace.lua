local Marketplace = {}

Marketplace.CONFIG = {
    defaultPageSize = 20,
    maxPageSize = 100,
    maxQuantity = 10000,
    maxSafeInteger = 9007199254740991,
    maxSearchLength = 100
}

local function isInteger(value, minimum)
    return type(value) == "number"
        and value >= minimum
        and value <= Marketplace.CONFIG.maxSafeInteger
        and value % 1 == 0
end

local function itemId(item)
    if type(item.id) == "string" and item.id ~= "" then
        return item.id
    end
    if type(item.model) == "string" and item.model ~= "" then
        return item.model
    end
    return nil
end

local function categoryMatches(item, category)
    return item.category == category
        or item.section == category
        or item.class == category
        or (category == "vehicles" and type(item.model) == "string")
end

local function searchableTextMatches(item, search)
    if search == "" then
        return true
    end

    local fields = { item.id, item.model, item.name, item.category, item.section, item.class, item.vendor }
    for _, field in pairs(fields) do
        if type(field) == "string" and string.find(string.lower(field), search, 1, true) then
            return true
        end
    end
    return false
end

function Marketplace.pageCatalog(catalog, filters)
    if type(catalog) ~= "table" then
        return { ok = false, reason = "invalid_catalog" }
    end
    if filters == nil then
        filters = {}
    elseif type(filters) ~= "table" then
        return { ok = false, reason = "invalid_filters" }
    end

    local category = filters.category
    if category ~= nil and type(category) ~= "string" then
        return { ok = false, reason = "invalid_category" }
    end

    local search = filters.search
    if search == nil then
        search = ""
    elseif type(search) ~= "string" then
        return { ok = false, reason = "invalid_search" }
    end
    search = string.lower(search:match("^%s*(.-)%s*$"))
    if #search > Marketplace.CONFIG.maxSearchLength then
        return { ok = false, reason = "search_too_long" }
    end

    local page = filters.page
    if page == nil then
        page = 1
    end
    local pageSize = filters.pageSize
    if pageSize == nil then
        pageSize = Marketplace.CONFIG.defaultPageSize
    end
    if not isInteger(page, 1) then
        return { ok = false, reason = "invalid_page" }
    end
    if not isInteger(pageSize, 1) or pageSize > Marketplace.CONFIG.maxPageSize then
        return { ok = false, reason = "invalid_page_size" }
    end

    local offset = (page - 1) * pageSize
    if not isInteger(offset, 0) then
        return { ok = false, reason = "invalid_page" }
    end

    local items = {}
    local total = 0
    for _, item in ipairs(catalog) do
        if type(item) ~= "table" or not itemId(item) then
            return { ok = false, reason = "invalid_item" }
        end

        local matchesCategory = category == nil or categoryMatches(item, category)
        if matchesCategory and searchableTextMatches(item, search) then
            total = total + 1
            if total > offset and #items < pageSize then
                items[#items + 1] = item
            end
        end
    end

    return {
        ok = true,
        items = items,
        page = page,
        pageSize = pageSize,
        total = total,
        totalPages = math.ceil(total / pageSize)
    }
end

function Marketplace.quotePurchase(balance, item, quantity, jobAuthorized)
    if not isInteger(balance, 0) then
        return { ok = false, reason = "invalid_balance" }
    end
    if type(item) ~= "table" or not itemId(item) then
        return { ok = false, reason = "invalid_item" }
    end
    if item.available == false or item.status == "draft" then
        return { ok = false, reason = "not_available" }
    end
    if item.jobLocked == true and jobAuthorized ~= true then
        return { ok = false, reason = "job_locked" }
    end
    if not isInteger(quantity, 1) or quantity > Marketplace.CONFIG.maxQuantity then
        return { ok = false, reason = "invalid_quantity" }
    end
    if not isInteger(item.price, 0) then
        return { ok = false, reason = "invalid_price" }
    end

    local total = item.price * quantity
    if not isInteger(total, 0) then
        return { ok = false, reason = "invalid_total" }
    end
    if balance < total then
        return { ok = false, reason = "insufficient_funds" }
    end

    return {
        ok = true,
        reason = "purchased",
        itemId = itemId(item),
        quantity = quantity,
        total = total,
        balanceAfter = balance - total
    }
end

function Marketplace.quoteSale(balance, item, quantity, owned, jobAuthorized)
    if not isInteger(balance, 0) then
        return { ok = false, reason = "invalid_balance" }
    end
    if type(item) ~= "table" or not itemId(item) then
        return { ok = false, reason = "invalid_item" }
    end
    if item.available == false or item.status == "draft" then
        return { ok = false, reason = "not_available" }
    end
    if item.jobLocked == true and jobAuthorized ~= true then
        return { ok = false, reason = "job_locked" }
    end
    if not isInteger(quantity, 1) or quantity > Marketplace.CONFIG.maxQuantity then
        return { ok = false, reason = "invalid_quantity" }
    end
    if not isInteger(owned, 0) then
        return { ok = false, reason = "invalid_inventory" }
    end
    if owned < quantity then
        return { ok = false, reason = "insufficient_items" }
    end
    if not isInteger(item.price, 0) then
        return { ok = false, reason = "invalid_price" }
    end

    local total = item.price * quantity
    local balanceAfter = balance + total
    if not isInteger(total, 0) or not isInteger(balanceAfter, 0) then
        return { ok = false, reason = "invalid_total" }
    end

    return {
        ok = true,
        reason = "sold",
        itemId = itemId(item),
        quantity = quantity,
        total = total,
        balanceAfter = balanceAfter,
        ownedAfter = owned - quantity
    }
end

return Marketplace
