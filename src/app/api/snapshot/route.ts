import { getDashboard } from "@/lib/snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const data = await getDashboard();
  return Response.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
