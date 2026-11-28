"use client";

import { useEffect, useState } from "react";
import type { DashboardPayload } from "@/lib/types";
import { Dashboard } from "./dashboard";

function snapshotUrls(): string[] {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  return [`${base}/snapshot.json`, "/api/snapshot"];
}

export function DashboardShell({ initial }: { initial: DashboardPayload }) {
  const [data, setData] = useState(initial);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      for (const url of snapshotUrls()) {
        try {
          const response = await fetch(url, { cache: "no-store" });
          if (!response.ok) continue;
          const json = (await response.json()) as DashboardPayload;
          if (!cancelled && json?.capturedAt && Array.isArray(json.stores)) {
            setData(json);
            return;
          }
        } catch {
          // Try the next URL.
        }
      }
    }

    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return <Dashboard data={data} />;
}
