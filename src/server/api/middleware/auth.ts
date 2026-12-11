import type { Context, MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";

import type { Role, SessionUser } from "@/lib/domain";

import { SESSION_COOKIE, sessionUserFromToken } from "../../auth/session";
import { ApiError } from "../../http";
import type { AppBindings } from "../types";

/** Loads the signed-in user (if any) into c.var.user. Never rejects on its own. */
export const sessionMiddleware: MiddlewareHandler<AppBindings> = async (c, next) => {
  c.set("user", await sessionUserFromToken(c.env, getCookie(c, SESSION_COOKIE)));
  await next();
};

export function requireUser(c: Context<AppBindings>): SessionUser {
  const user = c.get("user");
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Please log in to continue.");
  return user;
}

export function requireRole<R extends Role>(
  c: Context<AppBindings>,
  ...roles: R[]
): SessionUser & { role: R } {
  const user = requireUser(c);
  if (!roles.includes(user.role as R)) {
    throw new ApiError(403, "FORBIDDEN", "Your account type can't do that.");
  }
  return user as SessionUser & { role: R };
}
