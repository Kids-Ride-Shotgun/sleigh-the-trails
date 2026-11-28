import { getCache } from "@vercel/functions";
import { sql } from "./db";
import { loadNzdRates, toNzd } from "./fx";
import { samplePayload } from "./sample";
import { fetchStoreSnapshot } from "./shopify";
import {
  byGeoOrder,
  configuredStoreCount,
  DISCOUNT_TITLE,
  liveSignature,
  PROMO_NAME,
  REFRESH_EVERY_MS,
  SNAPSHOT_VERSION,
  STORES,
} from "./stores";
import { mergeSkuCounts, topSkus } from "./skus";
import { buildTimeline } from "./timeline";
import type { DashboardPayload, Split, StoreSnapshot } from "./types";

const SHARED_KEY = `snapshot-v${SNAPSHOT_VERSION}`;

type SnapshotRow = {
  captured_at: string;
  source: string;
  payload: DashboardPayload | string;
};

function parsePayload(row: SnapshotRow): DashboardPayload {
  const payload = typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload;
  return payload as DashboardPayload;
}

function emptySplit(): Split {
  return { five: 0, ten: 0, fifteen: 0, twenty: 0 };
}

function assemble(stores: StoreSnapshot[], capturedAt: string, source: "shopify" | "sample"): DashboardPayload {
  let orders = 0;
  let items = 0;
  let truncated = false;
  let savingsNzd = 0;
  let revenueNzd = 0;
  const oceania = emptySplit();
  const standard = emptySplit();

  for (const store of stores) {
    orders += store.orders;
    items += store.items;
    truncated = truncated || store.truncated;
    savingsNzd += store.savingsNzd;
    revenueNzd += store.revenueNzd;
    const split = store.tierScheme === "oceania" ? oceania : standard;
    split.five += store.tier5;
    split.ten += store.tier10;
    split.fifteen += store.tier15;
    split.twenty += store.tier20;
  }

  return {
    snapshotVersion: SNAPSHOT_VERSION,
    source,
    capturedAt,
    promoName: PROMO_NAME,
    discountTitle: DISCOUNT_TITLE,
    storeCount: STORES.length,
    liveStoreCount: STORES.filter((store) => store.live).length,
    orders,
    avgItems: orders ? Math.round((items / orders) * 100) / 100 : 0,
    truncated,
    savingsNzd: Math.round(savingsNzd * 100) / 100,
    revenueNzd: Math.round(revenueNzd * 100) / 100,
    oceania,
    standard,
    stores: byGeoOrder(stores),
    timeline: buildTimeline(stores, capturedAt),
    skus: topSkus(mergeSkuCounts(stores.map((store) => store.skus || [])), 10),
  };
}

function asPayload(value: unknown): DashboardPayload | null {
  if (!value || typeof value !== "object") return null;
  const payload = value as DashboardPayload;
  if (payload.snapshotVersion !== SNAPSHOT_VERSION) return null;
  if (!payload.capturedAt || !Array.isArray(payload.stores)) return null;
  return payload;
}

function sharedCache() {
  if (!process.env.VERCEL) return null;
  try {
    return getCache({ namespace: "sleigh-dashboard" });
  } catch {
    return null;
  }
}

async function readShared(): Promise<DashboardPayload | null> {
  const cache = sharedCache();
  if (!cache) return null;
  try {
    return asPayload(await cache.get(SHARED_KEY));
  } catch {
    return null;
  }
}

async function writeShared(payload: DashboardPayload): Promise<void> {
  const cache = sharedCache();
  if (!cache) return;
  try {
    await cache.set(SHARED_KEY, payload, { ttl: 60 * 60, name: "sleigh-dashboard" });
  } catch {
    // Local PGlite still holds a copy.
  }
}

async function latestRow(): Promise<SnapshotRow | null> {
  const shared = await readShared();
  if (shared) {
    return { captured_at: shared.capturedAt, source: shared.source, payload: shared };
  }
  const rows = await sql<SnapshotRow>(
    `select captured_at, source, payload from snapshots order by captured_at desc limit 1`,
  );
  return rows[0] ?? null;
}

async function saveSnapshot(payload: DashboardPayload): Promise<void> {
  await writeShared(payload);
  try {
    await sql(`insert into snapshots (captured_at, source, payload) values ($1, $2, $3)`, [
      payload.capturedAt,
      payload.source,
      JSON.stringify(payload),
    ]);
  } catch (error) {
    if (!process.env.VERCEL) throw error;
  }
}

export async function pollShopify(): Promise<DashboardPayload> {
  const rates = await loadNzdRates();
  const stores = await Promise.all(STORES.map((store) => fetchStoreSnapshot(store)));
  for (const store of stores) {
    store.savingsNzd = toNzd(store.savings, store.currency, rates);
    store.revenueNzd = toNzd(store.revenue, store.currency, rates);
    for (const day of store.days) {
      day.revenueNzd = toNzd(day.revenue, store.currency, rates);
    }
  }
  return assemble(stores, new Date().toISOString(), "shopify");
}

export async function getDashboard(force = false): Promise<DashboardPayload> {
  const tokens = configuredStoreCount();
  const latest = await latestRow();
  const latestPayload = latest ? parsePayload(latest) : null;
  const age = latest ? Date.now() - new Date(latest.captured_at).getTime() : Number.POSITIVE_INFINITY;
  const stale = !latest || age >= REFRESH_EVERY_MS;
  const sampleStale = latest?.source === "sample" && tokens > 0;
  const liveChanged =
    !!latestPayload &&
    latestPayload.stores.map((store) => `${store.key}:${store.live ? "1" : "0"}`).join(",") !==
      liveSignature();
  const versionChanged = latestPayload?.snapshotVersion !== SNAPSHOT_VERSION;

  if (!force && latest && latestPayload && !stale && !sampleStale && !liveChanged && !versionChanged) {
    return latestPayload;
  }

  const payload = tokens > 0 ? await pollShopify() : samplePayload();
  await saveSnapshot(payload);
  return payload;
}
