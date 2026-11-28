import { readFile } from "node:fs/promises";
import path from "node:path";
import { samplePayload } from "@/lib/sample";
import type { DashboardPayload } from "@/lib/types";
import { DashboardShell } from "./dashboard-shell";

export const dynamic = "force-static";

async function initialSnapshot(): Promise<DashboardPayload> {
  try {
    const raw = await readFile(path.join(process.cwd(), "public", "snapshot.json"), "utf8");
    const payload = JSON.parse(raw) as DashboardPayload;
    if (payload?.capturedAt && Array.isArray(payload.stores)) return payload;
  } catch {
    // Build without a snapshot file (local / first Pages run).
  }
  return samplePayload();
}

export default async function Page() {
  return <DashboardShell initial={await initialSnapshot()} />;
}
