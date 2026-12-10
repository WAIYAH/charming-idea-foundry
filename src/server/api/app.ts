import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";

import { ApiError } from "../http";
import { sessionMiddleware } from "./middleware/auth";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import {
  caretakerRoutes,
  financeRoutes,
  landlordRoutes,
  savedRoutes,
  tenantRoutes,
} from "./routes/dashboards";
import { requestRoutes, serviceRoutes } from "./routes/marketplace";
import { mediaApiRoutes, mediaFileRoutes } from "./routes/media";
import { propertyRoutes } from "./routes/properties";
import { seoRoutes } from "./routes/seo";
import { mpesaRoutes, tourRoutes } from "./routes/tours";
import type { AppBindings } from "./types";

export const api = new Hono<AppBindings>();

api.use("*", secureHeaders({ crossOriginResourcePolicy: "same-site" }));
// Rejects cross-site form/multipart/text posts. JSON and raw-upload requests from other
// origins need a CORS preflight, which this API never grants.
api.use("/api/*", csrf());
api.use("/api/*", sessionMiddleware);

api.get("/api/health", async (c) => {
  const [db, media] = await Promise.all([
    c.env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>(),
    c.env.MEDIA_BUCKET.head("__healthcheck__"),
  ]);
  return c.json({ ok: true, db: db?.ok === 1, media: media === null });
});

api.route("/api/auth", authRoutes);
api.route("/api/properties", propertyRoutes);
api.route("/api/media", mediaApiRoutes);
api.route("/api/requests", requestRoutes);
api.route("/api/services", serviceRoutes);
api.route("/api/saved", savedRoutes);
api.route("/api/tours", tourRoutes);
api.route("/api/mpesa", mpesaRoutes);
api.route("/api/tenant", tenantRoutes);
api.route("/api/landlord", landlordRoutes);
api.route("/api/caretakers", caretakerRoutes);
api.route("/api/finance", financeRoutes);
api.route("/api/admin", adminRoutes);
api.route("/media", mediaFileRoutes);
api.route("/", seoRoutes);

api.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "No such endpoint." } }, 404));

api.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields && { fields: error.fields }),
        },
      },
      error.status,
    );
  }
  // Raised by Hono middleware, e.g. csrf() rejecting a cross-site form post with 403.
  if (error instanceof HTTPException) {
    const code = error.status === 403 ? "FORBIDDEN" : "HTTP_ERROR";
    return c.json({ error: { code, message: error.message || "Request rejected." } }, error.status);
  }
  console.error(error);
  return c.json(
    { error: { code: "INTERNAL", message: "Something went wrong. Please try again." } },
    500,
  );
});
