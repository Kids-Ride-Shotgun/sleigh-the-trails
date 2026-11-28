import type { StoreConfig, StoreKey, TierScheme } from "./types";

export const PROMO_NAME = "Sleigh the Trails 2026";
export const DISCOUNT_TITLE = "Build your bundle";
export const API_VERSION = "2026-10";
export const REFRESH_EVERY_MS = 2 * 60 * 1000;
export const SNAPSHOT_VERSION = 16;
export const MAX_ORDER_PAGES = 50;
export const PROMO_CHART_START = "2026-11-24";
export const PROMO_CHART_END = "2026-12-01";
export const GEO_ORDER: StoreKey[] = ["us", "eu", "de", "uk", "fr", "ca", "au", "nz"];

export const STORES: StoreConfig[] = [
  {
    key: "us",
    label: "US",
    domain: "kids-ride-shotgun.myshopify.com",
    currency: "USD",
    tierScheme: "standard",
    live: true,
    envToken: "SHOPIFY_TOKEN_US",
  },
  {
    key: "eu",
    label: "EU",
    domain: "kids-ride-shotgun-eu.myshopify.com",
    currency: "EUR",
    tierScheme: "standard",
    live: true,
    envToken: "SHOPIFY_TOKEN_EU",
  },
  {
    key: "de",
    label: "DE",
    domain: "kids-ride-shotgun-de.myshopify.com",
    currency: "EUR",
    tierScheme: "standard",
    live: true,
    envToken: "SHOPIFY_TOKEN_DE",
  },
  {
    key: "uk",
    label: "UK",
    domain: "kids-ride-shotgun-uk.myshopify.com",
    currency: "GBP",
    tierScheme: "standard",
    live: true,
    envToken: "SHOPIFY_TOKEN_UK",
  },
  {
    key: "fr",
    label: "FR",
    domain: "kids-ride-shotgun-fr.myshopify.com",
    currency: "EUR",
    tierScheme: "standard",
    live: true,
    envToken: "SHOPIFY_TOKEN_FR",
  },
  {
    key: "ca",
    label: "CA",
    domain: "kids-ride-shotgun-can.myshopify.com",
    currency: "CAD",
    tierScheme: "standard",
    live: true,
    envToken: "SHOPIFY_TOKEN_CA",
  },
  {
    key: "au",
    label: "AU",
    domain: "kids-ride-shotgun-au.myshopify.com",
    currency: "AUD",
    tierScheme: "oceania",
    live: true,
    envToken: "SHOPIFY_TOKEN_AU",
  },
  {
    key: "nz",
    label: "NZ",
    domain: "kids-ride-shotgun-nz.myshopify.com",
    currency: "NZD",
    tierScheme: "oceania",
    live: true,
    envToken: "SHOPIFY_TOKEN_NZ",
  },
];

const GEO_RANK: Record<StoreKey, number> = Object.fromEntries(
  GEO_ORDER.map((key, index) => [key, index]),
) as Record<StoreKey, number>;

export function byGeoOrder<T extends { key: StoreKey }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => GEO_RANK[a.key] - GEO_RANK[b.key]);
}

export function tokenFor(store: StoreConfig): string {
  return process.env[store.envToken]?.trim() ?? "";
}

export function configuredStoreCount(): number {
  return STORES.filter((store) => tokenFor(store) !== "").length;
}

export function liveSignature(): string {
  return STORES.map((store) => `${store.key}:${store.live ? "1" : "0"}`).join(",");
}

function foldTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

export function matchBundleTier(title: string, scheme: TierScheme): number | null {
  const folded = foldTitle(title);
  const allowed = scheme === "oceania" ? new Set([5, 10, 20]) : new Set([10, 15, 20]);
  const match = folded.match(/(?:save|economise|spare)\s*(5|10|15|20)\s*%/);
  if (!match) return null;
  const tier = Number(match[1]);
  return allowed.has(tier) ? tier : null;
}

export function parseTitleSaving(title: string): number {
  const match = title.match(/\(\s*-?\s*(\d+(?:[.,]\d{1,2})?)\s*[€$£]/);
  if (!match) return 0;
  return Math.abs(Number(match[1].replace(",", ".")));
}
