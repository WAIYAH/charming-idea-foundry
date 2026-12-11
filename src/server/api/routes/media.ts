import { Hono } from "hono";

import { mediaUpdateSchema, mediaUploadQuerySchema } from "@/lib/validation";

import {
  countMedia,
  deleteMediaRow,
  findMedia,
  insertMedia,
  setPrimaryMedia,
  updateMediaDetails,
  type MediaRow,
} from "../../db/media";
import { ApiError, badRequest, conflict, notFound, parseJson, parseQuery } from "../../http";
import { newId, toBool } from "../../util";
import { requireRole } from "../middleware/auth";
import type { AppBindings } from "../types";
import { ownedProperty } from "./properties";

const MB = 1024 * 1024;
const RULES = {
  image: {
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
    maxBytes: 10 * MB,
    maxCount: 12,
  },
  // Workers accept request bodies up to 100 MB on the Free/Pro plans.
  video: {
    types: { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" },
    maxBytes: 95 * MB,
    maxCount: 2,
  },
} as const;

const KEY_PATTERN = /^properties\/[\w-]+\/[\w-]+\.(jpg|png|webp|mp4|webm|mov)$/;

async function ownedMedia(
  c: Parameters<typeof requireRole>[0],
  mediaId: string,
): Promise<MediaRow> {
  const landlord = requireRole(c, "landlord");
  const media = await findMedia(c.env.DB, mediaId);
  if (!media) throw notFound("Photo or video");
  await ownedProperty(c.env.DB, landlord, media.propertyId);
  return media;
}

/** Management endpoints, mounted at /api/media. */
export const mediaApiRoutes = new Hono<AppBindings>()
  /**
   * Streams the raw request body (the file itself, not multipart) straight into R2, so the
   * Worker never buffers a whole video in memory. Metadata travels in the query string.
   */
  .post("/upload", async (c) => {
    const landlord = requireRole(c, "landlord");
    const query = parseQuery(c, mediaUploadQuerySchema);
    const property = await ownedProperty(c.env.DB, landlord, query.propertyId);
    const rules = RULES[query.kind];

    const contentType = (c.req.header("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    const extension = (rules.types as Record<string, string>)[contentType];
    if (!extension) {
      const allowed = Object.keys(rules.types).join(", ");
      throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", `Upload one of: ${allowed}.`);
    }
    const size = Number(c.req.header("content-length"));
    if (!Number.isInteger(size) || size <= 0)
      throw new ApiError(411, "LENGTH_REQUIRED", "The upload size is missing.");
    if (size > rules.maxBytes) {
      throw new ApiError(
        413,
        "TOO_LARGE",
        `That file is too big. The limit is ${rules.maxBytes / MB} MB.`,
      );
    }
    const counts = await countMedia(c.env.DB, property.id);
    if ((query.kind === "image" ? counts.images : counts.videos) >= rules.maxCount) {
      throw conflict(
        `A listing can have up to ${rules.maxCount} ${query.kind === "image" ? "photos" : "videos"}.`,
      );
    }
    const body = c.req.raw.body;
    if (!body) throw badRequest("The upload is empty.");

    const key = `properties/${property.id}/${newId()}.${extension}`;
    await c.env.MEDIA_BUCKET.put(key, body, {
      httpMetadata: { contentType },
      customMetadata: { propertyId: property.id, uploadedBy: landlord.id },
    });
    try {
      const media = await insertMedia(c.env.DB, {
        propertyId: property.id,
        r2Key: key,
        url: `/media/${key}`,
        mediaType: query.kind,
        width: query.width ?? null,
        height: query.height ?? null,
        altText:
          query.alt ||
          `${property.title} — ${query.kind === "video" ? "walkthrough video" : "photo"}`,
        isPrimary: query.kind === "image" && !counts.hasPrimary ? 1 : 0,
      });
      return c.json(media, 201);
    } catch (error) {
      // Don't leave an orphaned object in R2 if the database write fails.
      await c.env.MEDIA_BUCKET.delete(key);
      throw error;
    }
  })

  .patch("/:id", async (c) => {
    const media = await ownedMedia(c, c.req.param("id"));
    const input = await parseJson(c, mediaUpdateSchema);
    if (input.isPrimary) {
      if (media.mediaType !== "image") throw badRequest("Only a photo can be the cover.");
      await setPrimaryMedia(c.env.DB, media.id, media.propertyId);
    }
    await updateMediaDetails(c.env.DB, media.id, input);
    return c.json({ ok: true });
  })

  .delete("/:id", async (c) => {
    const media = await ownedMedia(c, c.req.param("id"));
    await deleteMediaRow(c.env.DB, media);
    if (media.r2Key) await c.env.MEDIA_BUCKET.delete(media.r2Key);
    return c.json({ ok: true, wasCover: toBool(media.isPrimary) });
  });

function contentRange(
  range: R2Range | undefined,
  size: number,
): { header: string; length: number } | null {
  if (!range) return null;
  let offset: number;
  let length: number;
  if ("suffix" in range && range.suffix !== undefined) {
    offset = Math.max(0, size - range.suffix);
    length = size - offset;
  } else {
    offset = "offset" in range && range.offset !== undefined ? range.offset : 0;
    length = "length" in range && range.length !== undefined ? range.length : size - offset;
  }
  return { header: `bytes ${offset}-${offset + length - 1}/${size}`, length };
}

/** Public file serving from R2, mounted at /media. Supports Range so videos can seek. */
export const mediaFileRoutes = new Hono<AppBindings>().get("/*", async (c) => {
  const key = decodeURIComponent(new URL(c.req.url).pathname.replace(/^\/media\//, ""));
  if (!KEY_PATTERN.test(key)) throw notFound("File");

  const object = await c.env.MEDIA_BUCKET.get(key, {
    range: c.req.raw.headers,
    onlyIf: c.req.raw.headers,
  });
  if (!object) throw notFound("File");

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  // Keys are random and never reused, so files can be cached forever.
  headers.set("cache-control", "public, max-age=31536000, immutable");
  // Even if someone uploaded HTML disguised as an image, it can't run as a page.
  headers.set("content-security-policy", "default-src 'none'; sandbox");
  headers.set("x-content-type-options", "nosniff");

  // A conditional request matched (e.g. If-None-Match): R2 returns metadata without a body.
  if (!("body" in object)) return new Response(null, { status: 304, headers });

  const range = c.req.header("range") ? contentRange(object.range, object.size) : null;
  headers.set("content-length", String(range?.length ?? object.size));
  if (range) headers.set("content-range", range.header);
  return new Response(object.body, { status: range ? 206 : 200, headers });
});
