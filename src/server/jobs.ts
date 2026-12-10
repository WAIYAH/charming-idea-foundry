/** Entry point for the hourly cron trigger configured in wrangler.jsonc. */
export async function runScheduledJobs(env: Env): Promise<void> {
  // Escrow auto-release is added with the escrow ledger (Phase 4).
  void env;
}
