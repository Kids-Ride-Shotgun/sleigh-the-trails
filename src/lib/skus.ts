import type { SkuCount } from "./types";

export type { SkuCount };

const HANDLE_NAMES: Record<string, string> = {
  "shotgun-pro-evo-child-bike-seat": "Pro EVO",
  "shotgun-pro-kids-mtb-seat-combo": "Pro Combo",
  "shotgun-2-0-child-bike-seat-handlebars-combo": "2.0 Combo",
  "shotgun-combo": "Combo",
  "dirt-hero-off-road-balance-bike": "Dirt Hero",
  "dirt-hero": "Dirt Hero",
  "dirt-hero-v2": "Dirt Hero",
  "dialled-dino-windproof-kids-mtb-jersey": "Dino Jersey",
  "loose-lion-windproof-kids-mtb-jersey": "Lion Jersey",
  "upshift-unicorn-windproof-kids-mtb-jersey": "Unicorn Jersey",
  "uplift-balance-bike-backpack": "Uplift",
  "mtb-tow-rope": "Tow rope",
  "mtb-tow-rope-black": "Tow rope",
  "mtb-tow-rope-orange": "Tow rope",
  "kids-ride-shotgun-pogies": "Pogies",
  "shred-til-bed": "STB Book",
  "shred-til-bed-mtb-activity-pack": "Activity pack",
  "abus-youdrop-full-face": "ABUS YouDrop",
  "giro-scamp-ii-helmet": "Giro Scamp II",
  "giro-tremor-helmet": "Giro Tremor",
  "met-hooray-mips": "MET Hooray",
  "met-hooray": "MET Hooray",
  "leatt-enduro-jnr-helmet": "Leatt Enduro",
  "leatt-enduro": "Leatt Enduro",
  "hip-pack": "Hip pack",
  "kids-hip-pack": "Hip pack",
  "mtb-tow-rope-hip-pack": "Hip pack",
};

const TITLE_NAMES: { match: RegExp; label: string }[] = [
  { match: /pro evo/i, label: "Pro EVO" },
  { match: /2[\s.\-]*0.*(?:combo|child bike seat)/i, label: "2.0 Combo" },
  { match: /pro combo|pro kids mtb seat combo/i, label: "Pro Combo" },
  { match: /shotgun combo|\bcombo\b/i, label: "Combo" },
  { match: /dirt hero/i, label: "Dirt Hero" },
  { match: /dialled dino/i, label: "Dino Jersey" },
  { match: /loose lion/i, label: "Lion Jersey" },
  { match: /upshift unicorn/i, label: "Unicorn Jersey" },
  { match: /uplift/i, label: "Uplift" },
  { match: /tow rope/i, label: "Tow rope" },
  { match: /pogies/i, label: "Pogies" },
  { match: /activity pack/i, label: "Activity pack" },
  { match: /shred til bed/i, label: "STB Book" },
  { match: /abus|youdrop/i, label: "ABUS YouDrop" },
  { match: /scamp/i, label: "Giro Scamp II" },
  { match: /tremor/i, label: "Giro Tremor" },
  { match: /met hooray/i, label: "MET Hooray" },
  { match: /leatt/i, label: "Leatt Enduro" },
  { match: /hip.?pack/i, label: "Hip pack" },
];

function isExcludedSku(...parts: (string | null | undefined)[]): boolean {
  const haystack = parts
    .filter(Boolean)
    .join(" ")
    .replace(/[-_]/g, " ");
  return /shipping\s*protection/i.test(haystack);
}

function trimProductTitle(title: string): string {
  const trimmed = title
    .replace(/^kids ride shotgun\s+/i, "")
    .replace(/^shotgun\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return trimmed || title;
}

export function isDirtHeroGen1(handle?: string | null, title?: string | null): boolean {
  const key = (handle || "").trim().toLowerCase();
  if (key.includes("dirt-hero") && key.includes("generation-1")) return true;
  const haystack = `${key.replace(/-/g, " ")} ${title || ""}`.trim();
  if (!/dirt\s*hero/i.test(haystack)) return false;
  if (/generation\s*2|\bgen\s*2\b/i.test(haystack)) return false;
  return /generation\s*1|\bgen\s*1\b/i.test(haystack);
}

type Gen1Role = "parent" | "adapters" | "frame" | "wheels12" | "wheels14" | "magura";

const GEN1_SKU_ROLE: Record<string, Gen1Role> = {
  "KRSP-BIK-DH12R-1-WCA-1": "adapters",
  "KRS-BIK-DHBFW-01": "frame",
  "KRS-BIK-DH12WH-1": "wheels12",
  "KRS-BIK-DH14WH-1": "wheels14",
  "KRS-ACC-BRKIT-01": "magura",
};

export type Gen1Line = {
  currentQuantity?: number;
  quantity?: number;
  title?: string;
  sku?: string | null;
  variantTitle?: string | null;
  product?: { handle?: string | null; title?: string | null } | null;
  variant?: { sku?: string | null; title?: string | null } | null;
};

function gen1Role(line: Gen1Line): Gen1Role | null {
  const sku = (line.sku || line.variant?.sku || "").trim().toUpperCase();
  if (sku && GEN1_SKU_ROLE[sku]) return GEN1_SKU_ROLE[sku];
  const handle = (line.product?.handle || "").trim().toLowerCase();
  const title = `${line.product?.title || ""} ${line.variantTitle || ""} ${line.variant?.title || ""} ${line.title || ""}`;
  if (isDirtHeroGen1(handle, title)) return "parent";
  if (!/dirt\s*hero/i.test(`${handle.replace(/-/g, " ")} ${title}`)) return null;
  const upper = title.toUpperCase();
  if (upper.includes("ADAPTER")) return "adapters";
  if (upper.includes("FRAME") || upper.includes("RAHMEN")) return "frame";
  if (upper.includes("MAGURA") || upper.includes("MT4") || upper.includes("BRKIT")) return "magura";
  if (upper.includes("WHEEL") || upper.includes("RADSATZ") || upper.includes("ROUES")) {
    if (upper.includes("14")) return "wheels14";
    if (upper.includes("12")) return "wheels12";
  }
  return null;
}

/** Complete Gen1 bikes on one order. Parent line, or Simple Bundles parts. */
export function gen1CompleteUnits(lines: Gen1Line[]): number {
  const parts: Record<Gen1Role, number> = {
    parent: 0,
    adapters: 0,
    frame: 0,
    wheels12: 0,
    wheels14: 0,
    magura: 0,
  };
  for (const line of lines) {
    const role = gen1Role(line);
    if (!role) continue;
    const qty = Number(line.currentQuantity ?? line.quantity) || 0;
    if (qty > 0) parts[role] += qty;
  }
  if (parts.parent > 0) return parts.parent;
  const wheels = parts.wheels12 + parts.wheels14;
  if (!parts.adapters || !parts.frame || !wheels) return 0;
  return Math.min(parts.adapters, parts.frame, wheels);
}

export function skuLabel(handle?: string | null, title?: string | null): string {
  const key = (handle || "").trim().toLowerCase();
  if (key && HANDLE_NAMES[key]) return HANDLE_NAMES[key];
  const haystack = `${key.replace(/-/g, " ")} ${title || ""}`.trim();
  for (const row of TITLE_NAMES) {
    if (row.match.test(haystack)) return row.label;
  }
  return trimProductTitle((title || handle || "Unknown").trim()) || "Unknown";
}

export function addSkuUnits(
  counts: Map<string, number>,
  handle: string | null | undefined,
  title: string | null | undefined,
  units: number,
): void {
  if (units <= 0) return;
  if (isExcludedSku(handle, title)) return;
  const label = skuLabel(handle, title);
  if (isExcludedSku(label)) return;
  counts.set(label, (counts.get(label) || 0) + units);
}

export function topSkus(counts: Map<string, number> | SkuCount[], limit = 10): SkuCount[] {
  const rows = Array.isArray(counts)
    ? counts
    : [...counts.entries()].map(([label, units]) => ({ label, units }));
  return rows
    .filter((row) => row.units > 0 && !isExcludedSku(row.label))
    .sort((a, b) => b.units - a.units || a.label.localeCompare(b.label))
    .slice(0, limit);
}

export function mergeSkuCounts(groups: Iterable<SkuCount[]>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const group of groups) {
    for (const row of group) {
      if (row.units <= 0 || isExcludedSku(row.label)) continue;
      counts.set(row.label, (counts.get(row.label) || 0) + row.units);
    }
  }
  return counts;
}
