"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { axisDay, axisStamp, compactNzd, moneyNzd, number } from "@/lib/format";
import { GEO_ORDER } from "@/lib/stores";
import type { StoreKey, TimelineDay } from "@/lib/types";

type Metric = "revenue" | "orders";

const COLORS: Record<StoreKey, string> = {
  us: "#0F766E",
  eu: "#1A9B7C",
  de: "#7A5AF8",
  uk: "#2C6ECB",
  fr: "#E38BB3",
  ca: "#C61C6A",
  au: "#00A0C8",
  nz: "#8B5CF6",
};

function valueOf(day: TimelineDay, key: StoreKey, metric: Metric): number {
  return metric === "revenue" ? day.values[key].revenueNzd : day.values[key].orders;
}

function stackOrder(timeline: TimelineDay[], metric: Metric): StoreKey[] {
  return [...GEO_ORDER].sort((a, b) => {
    const totalA = timeline.reduce((sum, day) => sum + valueOf(day, a, metric), 0);
    const totalB = timeline.reduce((sum, day) => sum + valueOf(day, b, metric), 0);
    if (totalB !== totalA) return totalB - totalA;
    return GEO_ORDER.indexOf(a) - GEO_ORDER.indexOf(b);
  });
}

function curve(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (!n) return "";
  if (n === 1) return `M${xs[0].toFixed(2)},${ys[0].toFixed(2)}`;
  const dx = Array.from({ length: n - 1 }, (_, i) => xs[i + 1] - xs[i] || 1);
  const dy = Array.from({ length: n - 1 }, (_, i) => ys[i + 1] - ys[i]);
  const slope = dy.map((delta, i) => delta / dx[i]);
  const m = slope.map((s, i) => {
    if (i === 0) return s;
    if (slope[i - 1] * s <= 0) return 0;
    return (slope[i - 1] + s) / 2;
  });
  m.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 2 / Math.sqrt(s);
      m[i] = t * a * slope[i];
      m[i + 1] = t * b * slope[i];
    }
  }
  const ease = 0.84;
  let path = `M${xs[0].toFixed(2)},${ys[0].toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    const h = x1 - x0;
    const y0 = ys[i] + ((m[i] * ease) * h) / 3;
    const y1 = ys[i + 1] - ((m[i + 1] * ease) * h) / 3;
    path += `C${(x0 + h / 3).toFixed(2)},${y0.toFixed(2)} ${(x1 - h / 3).toFixed(2)},${y1.toFixed(2)} ${x1.toFixed(2)},${ys[i + 1].toFixed(2)}`;
  }
  return path;
}

function areaBand(xs: number[], top: number[], bottom: number[]): string {
  const upper = curve(xs, top);
  const lower = curve([...xs].reverse(), [...bottom].reverse());
  if (!upper || !lower) return "";
  return `${upper}${lower.replace(/^M/, "L")}Z`;
}

function pointerX(frame: HTMLDivElement, clientX: number, width: number): number {
  const rect = frame.getBoundingClientRect();
  if (!rect.width) return 0;
  return ((clientX - rect.left) / rect.width) * width;
}

export function TimelineChart({ timeline }: { timeline: TimelineDay[] }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 640, height: 240 });
  const [metric, setMetric] = useState<Metric>("revenue");
  const [hover, setHover] = useState<number | null>(null);
  const [focusKey, setFocusKey] = useState<StoreKey | null>(null);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.max(280, Math.round(rect.width));
      const height = Math.max(140, Math.round(rect.height));
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => {
    const { width, height } = size;
    const pad = { top: 8, right: 12, bottom: 22, left: 44 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const series = timeline.length === 1 ? [timeline[0], timeline[0]] : timeline;
    const order = stackOrder(timeline, metric);
    const keys = focusKey ? [focusKey] : order;
    const totals = series.map((day) => keys.reduce((sum, key) => sum + valueOf(day, key, metric), 0));
    const peak = Math.max(0, ...totals);
    const max = peak || 1;
    const xs = series.map((_, i) => pad.left + (i / (series.length - 1)) * innerW);
    const y = (value: number) => pad.top + innerH - (value / max) * innerH;
    const baseline = y(0);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((part) => ({
      y: y(max * part),
      label: metric === "revenue" ? compactNzd(max * part) : number(max * part),
    }));
    return { width, height, pad, innerH, max, xs, y, baseline, ticks, series, order };
  }, [timeline, metric, size, focusKey]);

  const legend = useMemo(
    () => layout.order.map((key) => ({ key, label: key.toUpperCase() })),
    [layout.order],
  );

  const bands = useMemo(() => {
    const { series, y, baseline, order } = layout;
    const zeros = series.map(() => baseline);
    if (focusKey) {
      return [
        {
          key: focusKey,
          top: series.map((day) => y(valueOf(day, focusKey, metric))),
          bottom: zeros,
        },
      ];
    }
    const acc = series.map(() => 0);
    return order.map((key) => {
      const bottom = acc.map(y);
      const top = series.map((day, i) => {
        acc[i] += valueOf(day, key, metric);
        return y(acc[i]);
      });
      return { key, top, bottom };
    });
  }, [layout, focusKey, metric]);

  const visible = focusKey ? legend.filter((row) => row.key === focusKey) : legend;
  const active = hover != null ? layout.series[hover] : null;
  const focusedTotal = focusKey
    ? timeline.reduce((sum, day) => sum + valueOf(day, focusKey, metric), 0)
    : null;
  const headline = (() => {
    if (metric === "revenue") {
      if (focusedTotal != null) return moneyNzd(focusedTotal);
      if (active) return moneyNzd(active.totalRevenueNzd);
      return moneyNzd(timeline.reduce((sum, day) => sum + day.totalRevenueNzd, 0));
    }
    if (focusedTotal != null) return number(focusedTotal);
    if (active) return number(active.totalOrders);
    return number(timeline.reduce((sum, day) => sum + day.totalOrders, 0));
  })();

  function setHoverFromPointer(event: MouseEvent<HTMLDivElement>) {
    const x = pointerX(event.currentTarget, event.clientX, layout.width);
    let best = 0;
    let dist = Infinity;
    layout.xs.forEach((px, i) => {
      const d = Math.abs(px - x);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    setHover(best);
  }

  return (
    <article className="card chart-card">
      <div className="chart-head">
        <div>
          <div className="label">{metric === "revenue" ? "Rev by GEO" : "Orders by GEO"}</div>
          <div className="value">{headline}</div>
        </div>
        <div className="seg" role="group" aria-label="Chart metric">
          <button
            type="button"
            aria-pressed={metric === "revenue"}
            className={metric === "revenue" ? "on" : ""}
            onClick={() => setMetric("revenue")}
            onPointerDown={() => setMetric("revenue")}
          >
            Revenue
          </button>
          <button
            type="button"
            aria-pressed={metric === "orders"}
            className={metric === "orders" ? "on" : ""}
            onClick={() => setMetric("orders")}
            onPointerDown={() => setMetric("orders")}
          >
            Orders
          </button>
        </div>
      </div>

      <div
        className="chart-frame"
        ref={frameRef}
        onMouseLeave={() => setHover(null)}
        onMouseMove={setHoverFromPointer}
      >
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          preserveAspectRatio="xMinYMid meet"
          role="img"
          aria-label={`Stacked ${metric === "revenue" ? "revenue" : "orders"} by GEO from 24 Nov to 1 Dec`}
        >
          {layout.ticks.map((tick, index) => (
            <g key={`${metric}-${index}`}>
              <line
                x1={layout.pad.left}
                x2={layout.width - layout.pad.right}
                y1={tick.y}
                y2={tick.y}
                className="chart-grid"
              />
              <text x={layout.pad.left - 8} y={tick.y + 4} className="chart-axis" textAnchor="end">
                {tick.label}
              </text>
            </g>
          ))}
          {bands.map((band) => (
            <g key={band.key}>
              <path
                d={areaBand(layout.xs, band.top, band.bottom)}
                fill={COLORS[band.key]}
                fillOpacity={0.28}
              />
              <path
                d={curve(layout.xs, band.top)}
                fill="none"
                stroke={COLORS[band.key]}
                strokeWidth={focusKey === band.key ? 2.5 : 1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          ))}
          {layout.series.map((day, i) => (
            <text
              key={day.date}
              x={layout.xs[i]}
              y={layout.height - 6}
              className="chart-axis"
              textAnchor={i === 0 ? "start" : i === layout.series.length - 1 ? "end" : "middle"}
            >
              {axisDay(day.date)}
            </text>
          ))}
          {hover != null ? (
            <line
              x1={layout.xs[hover]}
              x2={layout.xs[hover]}
              y1={layout.pad.top}
              y2={layout.height - layout.pad.bottom}
              className="chart-hover"
            />
          ) : null}
          {hover != null
            ? visible
                .filter((row) => valueOf(layout.series[hover], row.key, metric) > 0 || visible.length === 1)
                .map((row) => {
                  const band = bands.find((item) => item.key === row.key);
                  if (!band) return null;
                  return (
                    <circle
                      key={row.key}
                      cx={layout.xs[hover]}
                      cy={band.top[hover]}
                      r={4}
                      fill={COLORS[row.key]}
                      stroke="#fff"
                      strokeWidth={2}
                    />
                  );
                })
            : null}
        </svg>
        {active ? (
          <div className="chart-tip">
            <strong>{axisStamp(active.date)}</strong>
            {visible
              .filter((row) => valueOf(active, row.key, metric) > 0 || visible.length === 1)
              .map((row) => (
                <span key={row.key}>
                  <i style={{ background: COLORS[row.key] }} />
                  {row.label}{" "}
                  {metric === "revenue"
                    ? moneyNzd(active.values[row.key].revenueNzd)
                    : number(active.values[row.key].orders)}
                </span>
              ))}
          </div>
        ) : null}
      </div>

      <div className="chart-legend">
        {legend.map((row) => (
          <button
            type="button"
            key={row.key}
            className={focusKey && focusKey !== row.key ? "dim" : ""}
            onMouseEnter={() => setFocusKey(row.key)}
            onMouseLeave={() => setFocusKey(null)}
            onFocus={() => setFocusKey(row.key)}
            onBlur={() => setFocusKey(null)}
          >
            <i style={{ background: COLORS[row.key] }} />
            {row.label}
          </button>
        ))}
      </div>
    </article>
  );
}
