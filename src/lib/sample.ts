import { FALLBACK as NZD_RATES, toNzd } from "./fx";
import { byGeoOrder, DISCOUNT_TITLE, PROMO_NAME, SNAPSHOT_VERSION, STORES } from "./stores";
import { buildTimeline } from "./timeline";
import type { DashboardPayload, Split, StoreSnapshot } from "./types";

function emptySplit(): Split {
  return { five: 0, ten: 0, fifteen: 0, twenty: 0 };
}

function store(key: StoreSnapshot["key"], patch: Partial<StoreSnapshot>): StoreSnapshot {
  const config = STORES.find((row) => row.key === key)!;
  const merged: StoreSnapshot = {
    key: config.key,
    label: config.label,
    domain: config.domain,
    live: config.live,
    discountTitle: config.live ? DISCOUNT_TITLE : null,
    discountStatus: config.live ? "ACTIVE" : "NOT INSTALLED",
    startsAt: config.live ? "2026-11-24T11:00:00Z" : null,
    endsAt: config.live ? "2026-11-30T11:00:00Z" : null,
    currency: config.currency,
    tierScheme: config.tierScheme,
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
    error: null,
    days: [],
    skus: [],
    dirtHeroGen1Units: 0,
    ...patch,
  };
  merged.savingsNzd = toNzd(merged.savings, config.currency, NZD_RATES);
  merged.revenueNzd = toNzd(merged.revenue, config.currency, NZD_RATES);
  if (!merged.days.length && merged.orders) {
    merged.days = [
      {
        date: "2026-11-24",
        orders: merged.orders,
        revenue: merged.revenue,
        revenueNzd: merged.revenueNzd,
      },
    ];
  }
  merged.days = merged.days.map((day) => ({
    ...day,
    revenueNzd: toNzd(day.revenue, config.currency, NZD_RATES),
  }));
  return merged;
}

export function samplePayload(capturedAt = new Date().toISOString()): DashboardPayload {
  const unordered: StoreSnapshot[] = [
    store("us", {
      startsAt: "2026-11-25T01:50:53Z",
      endsAt: "2026-12-01T05:00:00Z",
      dirtHeroGen1Units: 6,
    }),
    store("uk", { startsAt: "2026-11-25T00:08:39Z", endsAt: "2026-12-01T00:00:00Z" }),
    store("ca", {
      startsAt: "2026-11-25T01:34:29Z",
      endsAt: "2026-12-01T05:00:00Z",
      dirtHeroGen1Units: 4,
    }),
    store("au", {
      orders: 7,
      savings: 1231.2,
      revenue: 4286.8,
      items: 28,
      avgItems: 4,
      avgOrderValue: 612.4,
      tier20: 7,
      days: [
        { date: "2026-11-24", orders: 4, revenue: 2450.4, revenueNzd: 0 },
        { date: "2026-11-25", orders: 3, revenue: 1836.4, revenueNzd: 0 },
      ],
    }),
    store("nz", {
      orders: 1,
      savings: 6.9,
      revenue: 62.1,
      items: 2,
      avgItems: 2,
      avgOrderValue: 62.1,
      tier5: 1,
      days: [{ date: "2026-11-25", orders: 1, revenue: 62.1, revenueNzd: 0 }],
    }),
    store("eu", {
      startsAt: "2026-11-24T22:16:07Z",
      endsAt: "2026-11-30T23:00:00Z",
      dirtHeroGen1Units: 3,
      orders: 2,
      savings: 172.3,
      revenue: 496.3,
      items: 7,
      avgItems: 3.5,
      avgOrderValue: 248.15,
      tier15: 1,
      tier20: 1,
      days: [
        { date: "2026-11-24", orders: 1, revenue: 220.1, revenueNzd: 0 },
        { date: "2026-11-25", orders: 1, revenue: 276.2, revenueNzd: 0 },
      ],
    }),
    store("de", {
      startsAt: "2026-11-24T23:40:17Z",
      endsAt: "2026-11-30T23:00:00Z",
      dirtHeroGen1Units: 2,
    }),
    store("fr", {
      startsAt: "2026-11-24T23:14:36Z",
      endsAt: "2026-11-30T23:00:00Z",
      dirtHeroGen1Units: 1,
    }),
  ];
  const stores = byGeoOrder(unordered);

  const oceania = emptySplit();
  const standard = emptySplit();
  let orders = 0;
  let items = 0;
  let savingsNzd = 0;
  let revenueNzd = 0;
  for (const row of stores) {
    orders += row.orders;
    items += row.items;
    savingsNzd += row.savingsNzd;
    revenueNzd += row.revenueNzd;
    const split = row.tierScheme === "oceania" ? oceania : standard;
    split.five += row.tier5;
    split.ten += row.tier10;
    split.fifteen += row.tier15;
    split.twenty += row.tier20;
  }

  return {
    snapshotVersion: SNAPSHOT_VERSION,
    source: "sample",
    capturedAt,
    promoName: PROMO_NAME,
    discountTitle: DISCOUNT_TITLE,
    storeCount: 8,
    liveStoreCount: STORES.filter((row) => row.live).length,
    orders,
    avgItems: orders ? Math.round((items / orders) * 100) / 100 : 0,
    truncated: false,
    savingsNzd: Math.round(savingsNzd * 100) / 100,
    revenueNzd: Math.round(revenueNzd * 100) / 100,
    oceania,
    standard,
    stores,
    timeline: buildTimeline(stores, capturedAt),
    skus: [
      { label: "Pro EVO", units: 14 },
      { label: "Pro Combo", units: 11 },
      { label: "Dirt Hero", units: 9 },
      { label: "2.0 Combo", units: 7 },
      { label: "Pogies", units: 6 },
      { label: "Tow rope", units: 5 },
      { label: "MET Hooray", units: 4 },
      { label: "Uplift", units: 3 },
      { label: "Leatt Enduro", units: 2 },
      { label: "Combo", units: 2 },
    ],
  };
}
