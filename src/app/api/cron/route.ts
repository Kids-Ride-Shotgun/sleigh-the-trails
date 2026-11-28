import { createRemoteJWKSet, jwtVerify } from "jose";
import { enqueueNextPoll } from "@/lib/poller";
import { getDashboard } from "@/lib/snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const GITHUB_JWKS = createRemoteJWKSet(
  new URL("https://token.actions.githubusercontent.com/.well-known/jwks.json"),
);
const ALLOWED_REPO = "kids-ride-shotgun/shopify-theme";

function bearer(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
}

async function authorized(request: Request): Promise<boolean> {
  const token = bearer(request);
  if (!token) return false;
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && token === secret) return true;
  try {
    const { payload } = await jwtVerify(token, GITHUB_JWKS, {
      issuer: "https://token.actions.githubusercontent.com",
      audience: "sleigh-the-trails",
    });
    return String(payload.repository ?? "").toLowerCase() === ALLOWED_REPO;
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  if (!(await authorized(request))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const data = await getDashboard(false);
  const queued = await enqueueNextPoll();
  return Response.json(
    {
      ok: true,
      capturedAt: data.capturedAt,
      source: data.source,
      orders: data.orders,
      queued,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
