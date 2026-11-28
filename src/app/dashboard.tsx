import { compactNzd, hoursLeft, moneyExact, moneyNzd, number, relativeFrom } from "@/lib/format";
import { byGeoOrder } from "@/lib/stores";
import type { DashboardPayload, SkuCount, StoreSnapshot } from "@/lib/types";
import { TimelineChart } from "./timeline-chart";

const assetBase = process.env.NEXT_PUBLIC_BASE_PATH || "";

type BarKind = "orders" | "revenue" | "aov";

function storeSplit(store: StoreSnapshot): string {
  if (store.tierScheme === "oceania") {
    return `${store.tier5}/${store.tier10}/${store.tier20}`;
  }
  return `${store.tier10}/${store.tier15}/${store.tier20}`;
}

function storeAov(store: StoreSnapshot): number {
  return store.orders ? store.revenueNzd / store.orders : 0;
}

function geoValue(store: StoreSnapshot, kind: BarKind): number {
  if (kind === "orders") return store.orders;
  if (kind === "revenue") return store.revenueNzd;
  return storeAov(store);
}

function SkuBars({ rows }: { rows: SkuCount[] }) {
  const max = Math.max(...rows.map((row) => row.units), 1);
  return (
    <div className="bars grow sku-bars">
      {rows.map((row) => (
        <div className="bar-row sku" key={row.label}>
          <span title={row.label}>{row.label}</span>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(row.units / max) * 100}%` }} />
          </div>
          <strong>{row.units}</strong>
        </div>
      ))}
    </div>
  );
}

function GeoBars({
  stores,
  max,
  kind,
}: {
  stores: StoreSnapshot[];
  max: number;
  kind: BarKind;
}) {
  const money = kind !== "orders";
  const ranked = [...stores].sort((a, b) => geoValue(b, kind) - geoValue(a, kind));
  return (
    <div className="bars grow">
      {ranked.map((store) => {
        const value = geoValue(store, kind);
        return (
          <div className={`bar-row site ${money ? "money" : ""}`} key={store.key}>
            <span>{store.label}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(value / max) * 100}%` }} />
            </div>
            <strong>{money ? compactNzd(value) : store.orders}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function Dashboard({ data }: { data: DashboardPayload }) {
  const stores = byGeoOrder(data.stores);
  const aov = data.orders ? data.revenueNzd / data.orders : 0;
  const maxStoreOrders = Math.max(...stores.map((store) => store.orders), 1);
  const maxStoreRevenue = Math.max(...stores.map((store) => store.revenueNzd), 1);
  const maxStoreAov = Math.max(...stores.map((store) => storeAov(store)), 1);
  const soonestEnd = stores
    .map((store) => store.endsAt)
    .filter((value): value is string => Boolean(value))
    .sort()[0];

  return (
    <main className="wrap">
      <header className="top">
        <h1 className="brand">
          <img
            src={`${assetBase}/sleigh-the-trails.svg`}
            alt="Sleigh the Trails 2026"
            width={648}
            height={80}
            decoding="async"
          />
        </h1>
        <div className="meta">
          Last snapshot <strong>{relativeFrom(data.capturedAt)}</strong>
          {soonestEnd ? (
            <>
              <span className="dot" aria-hidden="true">
                ·
              </span>
              Promo window {hoursLeft(soonestEnd)}
            </>
          ) : null}
        </div>
      </header>

      {data.source === "sample" ? (
        <div className="banner">
          Showing sample data. Add the eight Shopify Admin tokens to load the live snapshot.
        </div>
      ) : null}
      {data.truncated ? (
        <div className="banner">This snapshot hit the order-page cap on at least one store, so totals may be short.</div>
      ) : null}

      <section className="grid kpis">
        <article className="card">
          <div className="label">Promo orders</div>
          <div className="value">{number(data.orders)}</div>
          <div className="hint">{data.liveStoreCount} live geos</div>
        </article>
        <article className="card">
          <div className="label">Promo revenue</div>
          <div className="value">{moneyNzd(data.revenueNzd)}</div>
          <div className="hint">After discount, NZD</div>
        </article>
        <article className="card">
          <div className="label">Saved by Cuzzies</div>
          <div className="value">{moneyNzd(data.savingsNzd)}</div>
          <div className="hint">Converted to NZD</div>
        </article>
        <article className="card">
          <div className="label">AOV</div>
          <div className="value">{moneyNzd(aov)}</div>
          <div className="hint">After discount, NZD</div>
        </article>
        <article className="card">
          <div className="label">Avg bundle items</div>
          <div className="value">{number(data.avgItems, 1)}</div>
          <div className="hint">On discounted orders</div>
        </article>
      </section>

      <section className="body">
        <div className="col col-main">
          <TimelineChart timeline={data.timeline} />
          <article className="card geo-card">
            <div className="label">GEO Summary</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>GEO</th>
                    <th className="num">Orders</th>
                    <th className="num">Rev</th>
                    <th className="num">Saved</th>
                    <th className="num">Avg items</th>
                    <th className="num">Split</th>
                  </tr>
                </thead>
                <tbody>
                  {stores.map((store) => (
                    <tr key={store.key}>
                      <td>
                        <strong>{store.label}</strong>
                        {store.error ? <div className="warn">{store.error}</div> : null}
                      </td>
                      <td className="num">{number(store.orders)}</td>
                      <td className="num">{store.orders ? moneyExact(store.revenueNzd, "NZD") : "—"}</td>
                      <td className="num">{store.orders ? moneyExact(store.savingsNzd, "NZD") : "—"}</td>
                      <td className="num">{store.orders ? number(store.avgItems, 1) : "—"}</td>
                      <td className="num">{storeSplit(store)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <div className="col col-side">
          <article className="card bar-card">
            <div className="label">Orders by GEO</div>
            <GeoBars stores={stores} max={maxStoreOrders} kind="orders" />
          </article>
          <article className="card bar-card">
            <div className="label">Rev by GEO</div>
            <GeoBars stores={stores} max={maxStoreRevenue} kind="revenue" />
          </article>
          <article className="card bar-card">
            <div className="label">AOV by GEO</div>
            <GeoBars stores={stores} max={maxStoreAov} kind="aov" />
          </article>
          <article className="card bar-card">
            <div className="label">Top Performing SKUs</div>
            <SkuBars rows={data.skus || []} />
          </article>
        </div>
      </section>
    </main>
  );
}
