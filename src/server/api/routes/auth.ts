import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";

import { normalizeKenyanPhone } from "@/lib/format";
import { loginSchema, registerSchema } from "@/lib/validation";

import { hashPassword, verifyPassword } from "../../auth/password";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "../../auth/session";
import { createUser, findLoginCandidate, findSessionUser } from "../../db/users";
import { ApiError, parseJson } from "../../http";
import type { AppBindings } from "../types";

// Checked when the account doesn't exist, so a wrong phone number takes as long as a wrong
// password and response timing doesn't reveal who has an account.
const TIMING_DECOY_HASH =
  "pbkdf2_sha256$100000$+FUzsTwOB0wYzpHrqm4YrA==$F+3RGEtnsd5CBmPc0GgTNchYHr20KV+UidMFK4nGVPc=";

export const authRoutes = new Hono<AppBindings>()
  .post("/register", async (c) => {
    const input = await parseJson(c, registerSchema);
    const id = await createUser(c.env.DB, {
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      role: input.role,
      passwordHash: await hashPassword(input.password),
    });
    setCookie(
      c,
      SESSION_COOKIE,
      await createSessionToken(c.env, id),
      sessionCookieOptions(c.req.url),
    );
    return c.json({ user: await findSessionUser(c.env.DB, id) }, 201);
  })

  .post("/login", async (c) => {
    const { identifier, password } = await parseJson(c, loginSchema);
    const phone = normalizeKenyanPhone(identifier);
    const candidate = await findLoginCandidate(
      c.env.DB,
      phone ? { phone } : { email: identifier.toLowerCase() },
    );
    const passwordOk = await verifyPassword(password, candidate?.passwordHash ?? TIMING_DECOY_HASH);
    if (!candidate || !passwordOk) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "That phone/email and password don't match.");
    }
    if (!candidate.isActive) {
      throw new ApiError(
        403,
        "ACCOUNT_DISABLED",
        "This account has been deactivated. Contact your landlord.",
      );
    }
    setCookie(
      c,
      SESSION_COOKIE,
      await createSessionToken(c.env, candidate.id),
      sessionCookieOptions(c.req.url),
    );
    const { passwordHash: _hash, isActive: _active, ...user } = candidate;
    return c.json({ user });
  })

  .post("/logout", (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  })

  .get("/me", (c) => c.json({ user: c.get("user") }));
