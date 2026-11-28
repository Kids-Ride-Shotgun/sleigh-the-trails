export const NZ_TZ = "Pacific/Auckland";

export function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-NZ", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toFixed(0)} ${currency}`;
  }
}

export function moneyExact(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-NZ", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function moneyNzd(amount: number): string {
  return money(amount, "NZD");
}

export function number(value: number, digits = 0): string {
  return new Intl.NumberFormat("en-NZ", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatNz(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: NZ_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function relativeFrom(iso: string, now = Date.now()): string {
  const delta = now - new Date(iso).getTime();
  const minutes = Math.max(0, Math.round(delta / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function hoursLeft(endsAt: string | null, now = Date.now()): string | null {
  if (!endsAt) return null;
  const delta = new Date(endsAt).getTime() - now;
  if (delta <= 0) return "ended";
  const hours = Math.round(delta / 3600000);
  if (hours < 24) return `${hours}h left`;
  return `${Math.round(hours / 24)}d left`;
}

export function nzDay(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NZ_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function nzHour(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: NZ_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "00";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}`;
}

export function axisDay(stamp: string): string {
  const ymd = stamp.slice(0, 10);
  const date = new Date(`${ymd}T12:00:00+13:00`);
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: NZ_TZ,
    day: "numeric",
    month: "short",
  }).format(date);
}

export function axisStamp(stamp: string): string {
  return axisDay(stamp);
}

export function dayStamp(stamp: string): string {
  return stamp.slice(0, 10);
}

export function compactNzd(amount: number): string {
  if (amount >= 1000) {
    return `$${new Intl.NumberFormat("en-NZ", { maximumFractionDigits: 1 }).format(amount / 1000)}k`;
  }
  return money(amount, "NZD");
}

export function eachDate(start: string, end: string): string[] {
  const days: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    const [year, month, day] = cursor.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + 1));
    cursor = next.toISOString().slice(0, 10);
    if (days.length > 60) break;
  }
  return days;
}
