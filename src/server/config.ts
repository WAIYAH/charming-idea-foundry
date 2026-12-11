// Typed access to wrangler vars/secrets, with validation at the point of use.

export type MpesaMode = "mock" | "sandbox" | "production";

export function mpesaMode(env: Env): MpesaMode {
  const mode = env.MPESA_ENV;
  if (mode === "mock" || mode === "sandbox" || mode === "production") return mode;
  throw new Error(`MPESA_ENV must be mock, sandbox or production (got "${mode}")`);
}

export function platformFeePercent(env: Env): number {
  const percent = Number(env.PLATFORM_FEE_PERCENT);
  if (!Number.isFinite(percent) || percent < 0 || percent > 50) {
    throw new Error(
      `PLATFORM_FEE_PERCENT must be between 0 and 50 (got "${env.PLATFORM_FEE_PERCENT}")`,
    );
  }
  return percent;
}

/** Canonical origin for SEO URLs and callbacks; falls back to the request's own origin. */
export function publicBaseUrl(env: Env, requestUrl: string): string {
  const configured = env.PUBLIC_BASE_URL?.trim();
  return (configured || new URL(requestUrl).origin).replace(/\/+$/, "");
}

/**
 * Only an explicit "false" turns indexing off (the demo holds made-up listings), so a missing
 * value can never hide the production site from search engines.
 */
export function searchIndexingAllowed(env: Pick<Env, "ALLOW_INDEXING">): boolean {
  return env.ALLOW_INDEXING !== "false";
}

type DarajaSecretName = "MPESA_CONSUMER_KEY" | "MPESA_CONSUMER_SECRET" | "MPESA_PASSKEY";

/** Daraja credentials: required in sandbox and production, absent in the mock-mode demo. */
export function darajaSecret(env: Env, name: DarajaSecretName): string {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} is not set (needed when MPESA_ENV is sandbox or production)`);
  }
  return value;
}

export function jwtSecret(env: Env): string {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET is missing or shorter than 32 characters");
  }
  return env.JWT_SECRET;
}
