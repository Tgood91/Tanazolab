export const MARKETPLACE = {
  defaultPageSize: 20,
  maxPageSize: 100,
  maxQuantity: 10000,
  maxSafeInteger: Number.MAX_SAFE_INTEGER,
  maxSearchLength: 100,
} as const;

export type MarketItem = {
  id?: string;
  model?: string;
  name?: string;
  category?: string;
  section?: string;
  class?: string;
  vendor?: string;
  price?: number;
  available?: boolean;
  status?: string;
  jobLocked?: boolean;
  [key: string]: unknown;
};

export type CatalogFilters = {
  category?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

function isInteger(value: unknown, minimum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}

function isMarketItem(value: unknown): value is MarketItem {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (typeof item.id === "string" && item.id.length > 0)
    || (typeof item.model === "string" && item.model.length > 0);
}

function getItemId(item: MarketItem): string | undefined {
  if (typeof item.id === "string" && item.id.length > 0) return item.id;
  if (typeof item.model === "string" && item.model.length > 0) return item.model;
  return undefined;
}

function categoryMatches(item: MarketItem, category: string): boolean {
  return item.category === category
    || item.section === category
    || item.class === category
    || (category === "vehicles" && typeof item.model === "string");
}

function searchableTextMatches(item: MarketItem, search: string): boolean {
  if (search.length === 0) return true;
  const fields = [item.id, item.model, item.name, item.category, item.section, item.class, item.vendor];
  return fields.some((field) => typeof field === "string" && field.toLowerCase().includes(search));
}

function failure(reason: string) {
  return { ok: false as const, reason };
}

export function pageCatalog(catalog: unknown, filters: CatalogFilters = {}) {
  if (!Array.isArray(catalog)) return failure("invalid_catalog");
  if (filters === null || typeof filters !== "object") return failure("invalid_filters");
  if (filters.category !== undefined && typeof filters.category !== "string") {
    return failure("invalid_category");
  }
  if (filters.search !== undefined && typeof filters.search !== "string") {
    return failure("invalid_search");
  }

  const search = (filters.search ?? "").trim().toLowerCase();
  if (search.length > MARKETPLACE.maxSearchLength) return failure("search_too_long");

  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? MARKETPLACE.defaultPageSize;
  if (!isInteger(page, 1)) return failure("invalid_page");
  if (!isInteger(pageSize, 1) || pageSize > MARKETPLACE.maxPageSize) {
    return failure("invalid_page_size");
  }

  const offset = (page - 1) * pageSize;
  if (!Number.isSafeInteger(offset)) return failure("invalid_page");

  const items: MarketItem[] = [];
  let total = 0;
  for (const candidate of catalog) {
    if (!isMarketItem(candidate)) return failure("invalid_item");
    const item = candidate;

    const matchesCategory = filters.category === undefined || categoryMatches(item, filters.category);
    if (matchesCategory && searchableTextMatches(item, search)) {
      total++;
      if (total > offset && items.length < pageSize) items.push(item);
    }
  }

  return {
    ok: true as const,
    items,
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  };
}

export function quotePurchase(
  balance: number,
  item: MarketItem,
  quantity: number,
  jobAuthorized = false,
) {
  if (!isInteger(balance, 0)) return failure("invalid_balance");
  if (item === null || typeof item !== "object") return failure("invalid_item");
  const id = getItemId(item);
  if (!id) return failure("invalid_item");
  if (item.available === false || item.status === "draft") return failure("not_available");
  if (item.jobLocked === true && jobAuthorized !== true) return failure("job_locked");
  if (!isInteger(quantity, 1) || quantity > MARKETPLACE.maxQuantity) {
    return failure("invalid_quantity");
  }
  if (!isInteger(item.price, 0)) return failure("invalid_price");

  const total = item.price * quantity;
  if (!isInteger(total, 0)) return failure("invalid_total");
  if (balance < total) return failure("insufficient_funds");

  return {
    ok: true as const,
    reason: "purchased" as const,
    itemId: id,
    quantity,
    total,
    balanceAfter: balance - total,
  };
}

export function quoteSale(
  balance: number,
  item: MarketItem,
  quantity: number,
  owned: number,
  jobAuthorized = false,
) {
  if (!isInteger(balance, 0)) return failure("invalid_balance");
  if (item === null || typeof item !== "object") return failure("invalid_item");
  const id = getItemId(item);
  if (!id) return failure("invalid_item");
  if (item.available === false || item.status === "draft") return failure("not_available");
  if (item.jobLocked === true && jobAuthorized !== true) return failure("job_locked");
  if (!isInteger(quantity, 1) || quantity > MARKETPLACE.maxQuantity) {
    return failure("invalid_quantity");
  }
  if (!isInteger(owned, 0)) return failure("invalid_inventory");
  if (owned < quantity) return failure("insufficient_items");
  if (!isInteger(item.price, 0)) return failure("invalid_price");

  const total = item.price * quantity;
  const balanceAfter = balance + total;
  if (!isInteger(total, 0) || !isInteger(balanceAfter, 0)) return failure("invalid_total");

  return {
    ok: true as const,
    reason: "sold" as const,
    itemId: id,
    quantity,
    total,
    balanceAfter,
    ownedAfter: owned - quantity,
  };
}

export const marketplace = { pageCatalog, quotePurchase, quoteSale };
