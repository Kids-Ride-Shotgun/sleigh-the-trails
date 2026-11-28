export type NzdRates = Record<string, number>;

export const FALLBACK: NzdRates = {
  NZD: 1,
  AUD: 1.21,
  USD: 1.83,
  EUR: 2.0,
  GBP: 2.39,
  CAD: 1.28,
};

export function toNzd(amount: number, currency: string, rates: NzdRates): number {
  const rate = rates[currency] ?? FALLBACK[currency] ?? 0;
  return Math.round(amount * rate * 100) / 100;
}

export async function loadNzdRates(): Promise<NzdRates> {
  try {
    const response = await fetch(
      "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=NZD,USD,AUD,GBP,CAD",
      { cache: "no-store" },
    );
    if (!response.ok) return FALLBACK;
    const json = (await response.json()) as { rates?: Record<string, number> };
    const eurTo = json.rates || {};
    const nzd = Number(eurTo.NZD);
    if (!nzd) return FALLBACK;
    return {
      NZD: 1,
      EUR: nzd,
      USD: nzd / Number(eurTo.USD || 1),
      AUD: nzd / Number(eurTo.AUD || 1),
      GBP: nzd / Number(eurTo.GBP || 1),
      CAD: nzd / Number(eurTo.CAD || 1),
    };
  } catch {
    return FALLBACK;
  }
}
