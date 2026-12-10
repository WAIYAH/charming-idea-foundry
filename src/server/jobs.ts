import { releaseDueEscrows } from "./services/tours";

/** Entry point for the hourly cron trigger configured in wrangler.jsonc. */
export async function runScheduledJobs(env: Env): Promise<void> {
  const released = await releaseDueEscrows(env.DB);
  if (released) console.log(`Escrow job released ${released} viewing fee(s)`);
}
