import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { api } from "./server/api/app";
import { searchIndexingAllowed } from "./server/config";
import { runScheduledJobs } from "./server/jobs";

type StartHandler = {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response> | Response;
};

let startHandlerPromise: Promise<StartHandler> | undefined;

async function getStartHandler(): Promise<StartHandler> {
  if (!startHandlerPromise) {
    startHandlerPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as unknown as StartHandler,
    );
  }
  return startHandlerPromise;
}

/** Paths served by the Hono app instead of TanStack Start SSR. */
function isApiPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/media/") ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt"
  );
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

function withSecurityHeaders(response: Response, env: Env): Response {
  // Responses from other handlers can have immutable headers; copy before editing.
  const secured = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!secured.headers.has(name)) secured.headers.set(name, value);
  }
  if (!searchIndexingAllowed(env)) secured.headers.set("X-Robots-Tag", "noindex, nofollow");
  return secured;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return errorPageResponse();
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

function errorPageResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request, env, ctx) {
    if (isApiPath(new URL(request.url).pathname)) {
      return withSecurityHeaders(await api.fetch(request, env, ctx), env);
    }
    try {
      const handler = await getStartHandler();
      const response = await handler.fetch(request, env, ctx);
      return withSecurityHeaders(await normalizeCatastrophicSsrResponse(response), env);
    } catch (error) {
      console.error(error);
      return errorPageResponse();
    }
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runScheduledJobs(env));
  },
} satisfies ExportedHandler<Env>;
