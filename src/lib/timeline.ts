import { dayStamp, eachDate } from "./format";
import { PROMO_CHART_END, PROMO_CHART_START, STORES } from "./stores";
import type { StoreKey, StoreSnapshot, TimelineDay } from "./types";

export function emptyDayValues(): TimelineDay["values"] {
  return Object.fromEntries(STORES.map((store) => [store.key, { orders: 0, revenueNzd: 0 }])) as TimelineDay["values"];
}

function addPoint(
  map: Map<string, { orders: number; revenueNzd: number }>,
  stamp: string,
  orders: number,
  revenueNzd: number,
) {
  const current = map.get(stamp) || { orders: 0, revenueNzd: 0 };
  current.orders += orders;
  current.revenueNzd += revenueNzd;
  map.set(stamp, current);
}

export function buildTimeline(stores: StoreSnapshot[], _capturedAt: string): TimelineDay[] {
  const slots = eachDate(PROMO_CHART_START, PROMO_CHART_END);

  const lookup = new Map<string, Map<string, { orders: number; revenueNzd: number }>>();
  for (const store of stores) {
    const bySlot = new Map<string, { orders: number; revenueNzd: number }>();
    for (const day of store.days || []) {
      addPoint(bySlot, dayStamp(day.date), day.orders, day.revenueNzd);
    }
    lookup.set(store.key, bySlot);
  }

  return slots.map((date) => {
    const values = emptyDayValues();
    let totalOrders = 0;
    let totalRevenueNzd = 0;
    for (const store of stores) {
      const point = lookup.get(store.key)?.get(date);
      const orders = point?.orders ?? 0;
      const revenueNzd = point?.revenueNzd ?? 0;
      values[store.key as StoreKey] = { orders, revenueNzd };
      totalOrders += orders;
      totalRevenueNzd += revenueNzd;
    }
    return {
      date,
      totalOrders,
      totalRevenueNzd: Math.round(totalRevenueNzd * 100) / 100,
      values,
    };
  });
}
