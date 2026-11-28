import { enqueueNextPoll, handlePollCallback } from "@/lib/poller";
import { getDashboard } from "@/lib/snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const processPoll = handlePollCallback(async () => {
  try {
    await getDashboard(true);
  } finally {
    await enqueueNextPoll();
  }
});

export async function POST(request: Request) {
  return processPoll(request);
}
