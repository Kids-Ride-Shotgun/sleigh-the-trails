export type StoreKey = "us" | "uk" | "ca" | "au" | "nz" | "eu" | "de" | "fr";

export type TierScheme = "oceania" | "standard";

export type StoreConfig = {
  key: StoreKey;
  label: string;
  domain: string;
  currency: string;
  tierScheme: TierScheme;
  live: boolean;
  envToken: string;
};

export type SkuCount = {
  label: string;
  units: number;
};

export type StoreSnapshot = {
  key: StoreKey;
  label: string;
  domain: string;
  live: boolean;
  discountTitle: string | null;
  discountStatus: string | null;
  startsAt: string | null;
  endsAt: string | null;
  currency: string;
  tierScheme: TierScheme;
  orders: number;
  savings: number;
  savingsNzd: number;
  revenue: number;
  revenueNzd: number;
  items: number;
  avgItems: number;
  avgOrderValue: number;
  tier5: number;
  tier10: number;
  tier15: number;
  tier20: number;
  truncated: boolean;
  error: string | null;
  days: StoreDay[];
  skus: SkuCount[];
};

export type StoreDay = {
  date: string;
  orders: number;
  revenue: number;
  revenueNzd: number;
};

export type Split = {
  five: number;
  ten: number;
  fifteen: number;
  twenty: number;
};

export type DashboardPayload = {
  snapshotVersion: number;
  source: "shopify" | "sample";
  capturedAt: string;
  promoName: string;
  discountTitle: string;
  storeCount: number;
  liveStoreCount: number;
  orders: number;
  avgItems: number;
  truncated: boolean;
  savingsNzd: number;
  revenueNzd: number;
  oceania: Split;
  standard: Split;
  stores: StoreSnapshot[];
  timeline: TimelineDay[];
  skus: SkuCount[];
};

export type TimelineDay = {
  date: string;
  totalOrders: number;
  totalRevenueNzd: number;
  values: Record<StoreKey, { orders: number; revenueNzd: number }>;
};
