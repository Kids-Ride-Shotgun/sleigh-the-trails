import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { samplePayload } from "../src/lib/sample";
import { pollShopify } from "../src/lib/snapshot";
import { configuredStoreCount } from "../src/lib/stores";

async function main() {
  const out = path.join(process.cwd(), "public", "snapshot.json");
  const payload = configuredStoreCount() > 0 ? await pollShopify() : samplePayload();
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, `${JSON.stringify(payload)}\n`);
  console.log(
    JSON.stringify({
      ok: true,
      source: payload.source,
      capturedAt: payload.capturedAt,
      orders: payload.orders,
      stores: configuredStoreCount(),
      path: "public/snapshot.json",
    }),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
