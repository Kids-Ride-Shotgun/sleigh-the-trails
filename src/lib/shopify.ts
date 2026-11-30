import {
  API_VERSION,
  DISCOUNT_TITLE,
  GEN1_SOLD_SINCE,
  matchBundleTier,
  MAX_ORDER_PAGES,
  parseTitleSaving,
  tokenFor,
} from "./stores";
import { nzHour } from "./format";
import { addSkuUnits, gen1CompleteUnits, topSkus } from "./skus";
import type { StoreConfig, StoreDay, StoreSnapshot, TierScheme } from "./types";

type MoneyV2 = { amount?: string; currencyCode?: string };

type DiscountApp = {
  __typename?: string;
  title?: string;
  value?: { amount?: string; currencyCode?: string; percentage?: number };
};

type Allocation = {
  allocatedAmountSet?: { shopMoney?: MoneyV2 };
  discountApplication?: { title?: string };
};

type OrderNode = {
  createdAt?: string;
  cancelledAt?: string | null;
  currentSubtotalPriceSet?: { shopMoney?: MoneyV2 };
  currentCartDiscountAmountSet?: { shopMoney?: MoneyV2 };
  discountApplications?: { nodes?: DiscountApp[] };
  lineItems?: {
    nodes?: {
      currentQuantity?: number;
      quantity?: number;
      title?: string;
      sku?: string | null;
      variantTitle?: string | null;
      product?: { handle?: string | null; title?: string | null } | null;
      variant?: { sku?: string | null; title?: string | null } | null;
      discountAllocations?: Allocation[];
    }[];
  };
};

type DiscountNode = {
  discount?: {
    __typename?: string;
    title?: string;
    status?: string;
    startsAt?: string | null;
    endsAt?: string | null;
  };
};

type OrdersResponse = {
  orders?: {
    pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
    edges?: { node?: OrderNode }[];
  };
};

const DISCOUNT_QUERY = `#graphql
  query BundleDiscount {
    discountNodes(first: 10, query: "title:\\"Build your bundle\\"") {
      nodes {
        discount {
          __typename
          ... on DiscountAutomaticApp {
            title
            status
            startsAt
            endsAt
          }
        }
      }
    }
  }
`;

const ORDERS_QUERY = `#graphql
  query BundleOrders($query: String!, $cursor: String) {
    orders(first: 100, reverse: true, query: $query, after: $cursor) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          createdAt
          cancelledAt
          currentSubtotalPriceSet { shopMoney { amount currencyCode } }
          currentCartDiscountAmountSet { shopMoney { amount currencyCode } }
          discountApplications(first: 10) {
            nodes {
              __typename
              ... on AutomaticDiscountApplication {
                title
                value {
                  ... on MoneyV2 { amount currencyCode }
                  ... on PricingPercentageValue { percentage }
                }
              }
            }
          }
          lineItems(first: 50) {
            nodes {
              currentQuantity
              quantity
              title
              sku
              variantTitle
              product { handle title }
              variant { sku title }
              discountAllocations {
                allocatedAmountSet { shopMoney { amount currencyCode } }
                discountApplication {
                  ... on AutomaticDiscountApplication { title }
                }
              }
            }
          }
        }
      }
    }
  }
`;

async function adminGraphql<T>(
  domain: string,
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch(`https://${domain}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": token,
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const json = (await response.json()) as {
    data?: T;
    errors?: { message?: string }[];
  };
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (json.errors?.length) {
    throw new Error(json.errors.map((error) => error.message || "GraphQL error").join("; "));
  }
  if (!json.data) throw new Error("Empty Admin response");
  return json.data;
}

function bundleApps(order: OrderNode, scheme: TierScheme): DiscountApp[] {
  return (order.discountApplications?.nodes || []).filter(
    (app) =>
      app.__typename === "AutomaticDiscountApplication" &&
      matchBundleTier(String(app.title || ""), scheme) != null,
  );
}

function bundleTitles(order: OrderNode, scheme: TierScheme): string[] {
  const titles = bundleApps(order, scheme).map((app) => String(app.title || ""));
  for (const line of order.lineItems?.nodes || []) {
    for (const allocation of line.discountAllocations || []) {
      const title = String(allocation.discountApplication?.title || "");
      if (matchBundleTier(title, scheme) != null) titles.push(title);
    }
  }
  return titles;
}

function allocationSaving(allocation: Allocation, scheme: TierScheme): number {
  const title = String(allocation.discountApplication?.title || "");
  if (matchBundleTier(title, scheme) == null) return 0;
  const allocated = Number(allocation.allocatedAmountSet?.shopMoney?.amount || 0);
  return allocated > 0 ? allocated : parseTitleSaving(title);
}

function orderSaving(order: OrderNode, apps: DiscountApp[], scheme: TierScheme): number {
  let allocated = 0;
  for (const line of order.lineItems?.nodes || []) {
    for (const allocation of line.discountAllocations || []) {
      allocated += allocationSaving(allocation, scheme);
    }
  }
  if (allocated > 0) return allocated;

  const fromValue = apps.reduce((sum, app) => sum + Number(app.value?.amount || 0), 0);
  if (fromValue > 0) return fromValue;

  const fromTitles = apps.reduce((sum, app) => sum + parseTitleSaving(String(app.title || "")), 0);
  if (fromTitles > 0) return fromTitles;

  const automatic = (order.discountApplications?.nodes || []).filter(
    (app) => app.__typename === "AutomaticDiscountApplication",
  );
  if (automatic.length === apps.length) {
    return Number(order.currentCartDiscountAmountSet?.shopMoney?.amount || 0);
  }
  return 0;
}

function emptyStore(store: StoreConfig, error: string | null = null): StoreSnapshot {
  return {
    key: store.key,
    label: store.label,
    domain: store.domain,
    live: store.live,
    discountTitle: null,
    discountStatus: null,
    startsAt: null,
    endsAt: null,
    currency: store.currency,
    tierScheme: store.tierScheme,
    orders: 0,
    savings: 0,
    savingsNzd: 0,
    revenue: 0,
    revenueNzd: 0,
    items: 0,
    avgItems: 0,
    avgOrderValue: 0,
    tier5: 0,
    tier10: 0,
    tier15: 0,
    tier20: 0,
    truncated: false,
    error,
    days: [],
    skus: [],
    dirtHeroGen1Units: 0,
  };
}

export async function fetchStoreSnapshot(store: StoreConfig): Promise<StoreSnapshot> {
  const token = tokenFor(store);
  if (!token) {
    return emptyStore(store, store.live ? "Admin token not set" : "Admin token not set · theme unpublished");
  }

  try {
    const discountData = await adminGraphql<{
      discountNodes?: { nodes?: DiscountNode[] };
    }>(store.domain, token, DISCOUNT_QUERY);

    const discount = (discountData.discountNodes?.nodes || [])
      .map((node) => node.discount)
      .find((row) => row?.title === DISCOUNT_TITLE);

    const snapshot = emptyStore(store);
    snapshot.discountTitle = discount?.title ?? null;
    snapshot.discountStatus = discount?.status ?? (store.live ? "MISSING" : "NOT INSTALLED");
    snapshot.startsAt = discount?.startsAt ?? null;
    snapshot.endsAt = discount?.endsAt ?? null;

    const since = (discount?.startsAt || "2026-11-24").slice(0, 10);
    let cursor: string | null = null;
    let pages = 0;
    let orderCount = 0;
    let savings = 0;
    let items = 0;
    let subtotal = 0;
    let currency = store.currency;
    const scheme = store.tierScheme;
    const tiers = { 5: 0, 10: 0, 15: 0, 20: 0 };
    const byDay = new Map<string, StoreDay>();
    const skuCounts = new Map<string, number>();
    let dirtHeroGen1Units = 0;
    let truncated = false;

    while (pages < MAX_ORDER_PAGES) {
      pages += 1;
      const data: OrdersResponse = await adminGraphql<OrdersResponse>(store.domain, token, ORDERS_QUERY, {
        query: `created_at:>=${since}`,
        cursor,
      });
      const connection = data.orders;
      for (const edge of connection?.edges || []) {
        const order = edge.node;
        if (!order || order.cancelledAt) continue;
        if (!order.createdAt || Date.parse(order.createdAt) >= Date.parse(GEN1_SOLD_SINCE)) {
          dirtHeroGen1Units += gen1CompleteUnits(order.lineItems?.nodes || []);
        }
        const titles = bundleTitles(order, scheme);
        if (!titles.length) continue;
        const apps = bundleApps(order, scheme);
        const qty = (order.lineItems?.nodes || []).reduce((sum, line) => {
          const units = Number(line.currentQuantity ?? line.quantity) || 0;
          addSkuUnits(skuCounts, line.product?.handle, line.product?.title || line.title, units);
          return sum + units;
        }, 0);
        const saving = orderSaving(order, apps, scheme);
        const tier = matchBundleTier(titles[0], scheme) ?? 0;
        const shopMoney =
          order.currentSubtotalPriceSet?.shopMoney ||
          order.currentCartDiscountAmountSet?.shopMoney;
        const revenue = Number(order.currentSubtotalPriceSet?.shopMoney?.amount || 0);
        orderCount += 1;
        savings += saving;
        items += qty;
        subtotal += revenue;
        currency = shopMoney?.currencyCode || currency;
        if (tier === 5 || tier === 10 || tier === 15 || tier === 20) tiers[tier] += 1;
        const date = nzHour(order.createdAt || `${since}T00:00:00Z`);
        const bucket = byDay.get(date) || { date, orders: 0, revenue: 0, revenueNzd: 0 };
        bucket.orders += 1;
        bucket.revenue += revenue;
        byDay.set(date, bucket);
      }
      const more = Boolean(connection?.pageInfo?.hasNextPage && connection.pageInfo.endCursor);
      if (!more) {
        truncated = false;
        break;
      }
      cursor = connection?.pageInfo?.endCursor ?? null;
      if (pages >= MAX_ORDER_PAGES) truncated = true;
    }

    snapshot.currency = currency;
    snapshot.orders = orderCount;
    snapshot.savings = Math.round(savings * 100) / 100;
    snapshot.revenue = Math.round(subtotal * 100) / 100;
    snapshot.items = items;
    snapshot.avgItems = orderCount ? Math.round((items / orderCount) * 100) / 100 : 0;
    snapshot.avgOrderValue = orderCount ? Math.round((subtotal / orderCount) * 100) / 100 : 0;
    snapshot.tier5 = tiers[5];
    snapshot.tier10 = tiers[10];
    snapshot.tier15 = tiers[15];
    snapshot.tier20 = tiers[20];
    snapshot.days = [...byDay.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((day) => ({
        ...day,
        revenue: Math.round(day.revenue * 100) / 100,
      }));
    snapshot.skus = topSkus(skuCounts, 50);
    snapshot.dirtHeroGen1Units = dirtHeroGen1Units;
    snapshot.truncated = truncated;
    snapshot.error = truncated
      ? `Partial snapshot: scanned ${MAX_ORDER_PAGES * 100} recent orders`
      : null;
    return snapshot;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Admin request failed";
    return emptyStore(store, message.replace(/shpat_[a-z0-9]+/gi, "[redacted]"));
  }
}
