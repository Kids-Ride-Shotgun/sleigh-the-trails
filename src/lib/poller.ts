import { QueueClient } from "@vercel/queue";
import { REFRESH_EVERY_MS } from "./stores";

export const POLL_TOPIC = "sleigh-poll";

const queue = new QueueClient({ region: "iad1" });
export const { handleCallback: handlePollCallback } = queue;

function slot(at: number): number {
  return Math.floor(at / REFRESH_EVERY_MS);
}

function slotKey(at: number): string {
  return `sleigh-poll-${slot(at)}`;
}

/** Queue the next 2-minute slot. Duplicate keys in the same slot are dropped. */
export async function enqueueNextPoll(from = Date.now()): Promise<boolean> {
  if (!process.env.VERCEL) return false;
  const next = (slot(from) + 1) * REFRESH_EVERY_MS;
  const delaySeconds = Math.max(1, Math.ceil((next - Date.now()) / 1000));
  try {
    await queue.send(
      POLL_TOPIC,
      { slot: slot(next) },
      {
        delaySeconds,
        idempotencyKey: slotKey(next),
      },
    );
    return true;
  } catch (error) {
    console.error("sleigh-poll enqueue failed", error);
    return false;
  }
}

export async function ensurePoller(): Promise<void> {
  await enqueueNextPoll();
}
