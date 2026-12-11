import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";

import { SESSION_COOKIE, sessionUserFromToken } from "../auth/session";

/** The signed-in user for SSR and route guards (same cookie the Hono API reads). */
export const getSessionUser = createServerFn({ method: "GET" }).handler(async () =>
  sessionUserFromToken(env, getCookie(SESSION_COOKIE)),
);
