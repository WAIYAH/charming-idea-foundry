import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";

import { ApiError } from "../http";
import type { AppBindings } from "./types";

export const api = new Hono<AppBindings>();

api.use("*", secureHeaders({ crossOriginResourcePolicy: "same-site" }));
// Rejects cross-site form/multipart posts. JSON and raw-upload requests from other origins
// already need a CORS preflight, which this API never grants.
api.use("/api/*", csrf());

api.get("/api/health", async (c) => {
  const [db, media] = await Promise.all([
    c.env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>(),
    c.env.MEDIA_BUCKET.head("__healthcheck__"),
  ]);
  return c.json({ ok: true, db: db?.ok === 1, media: media === null });
});

api.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "No such endpoint." } }, 404));

api.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json(
      { error: { code: error.code, message: error.message, ...(error.fields && { fields: error.fields }) } },
      error.status,
    );
  }
  console.error(error);
  return c.json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } }, 500);
});
