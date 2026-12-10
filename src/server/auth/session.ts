import { sign, verify } from "hono/jwt";

import type { SessionUser } from "@/lib/domain";

import { jwtSecret } from "../config";
import { findSessionUser } from "../db/users";

export const SESSION_COOKIE = "crib_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export async function createSessionToken(env: Env, userId: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign({ sub: userId, iat: now, exp: now + SESSION_TTL_SECONDS }, jwtSecret(env), "HS256");
}

/** Resolves a session cookie to an active user, or null for a missing/invalid/expired token. */
export async function sessionUserFromToken(
  env: Env,
  token: string | undefined,
): Promise<SessionUser | null> {
  if (!token) return null;
  const secret = jwtSecret(env);
  let userId: unknown;
  try {
    // The algorithm is pinned so a token can't choose its own (algorithm-confusion attacks).
    userId = (await verify(token, secret, "HS256"))["sub"];
  } catch {
    return null;
  }
  return typeof userId === "string" ? findSessionUser(env.DB, userId) : null;
}

export function sessionCookieOptions(requestUrl: string) {
  return {
    httpOnly: true,
    // Browsers treat http://localhost as secure, but curl and older tools don't; only
    // require HTTPS when the site is actually served over it.
    secure: new URL(requestUrl).protocol === "https:",
    sameSite: "Lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
