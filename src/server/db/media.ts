import type { MediaItem } from "@/lib/domain";

import { newId, nowIso, toBool } from "../util";

export const MEDIA_SELECT = `
  m.id, m.property_id AS propertyId, m.r2_key AS r2Key, m.url, m.media_type AS mediaType,
  m.width, m.height, m.alt_text AS altText, m.is_primary AS isPrimary, m.sort_order AS sortOrder`;

export type MediaRow = {
  id: string;
  propertyId: string;
  r2Key: string | null;
  url: string;
  mediaType: "image" | "video";
  width: number | null;
  height: number | null;
  altText: string;
  isPrimary: number;
  sortOrder: number;
};

export function toMedia(row: MediaRow): MediaItem {
  return {
    id: row.id,
    url: row.url,
    mediaType: row.mediaType,
    width: row.width,
    height: row.height,
    altText: row.altText,
    isPrimary: toBool(row.isPrimary),
    sortOrder: row.sortOrder,
  };
}

/** Groups media rows by property, preserving the query's ORDER BY. */
export function groupMedia(rows: MediaRow[]): Map<string, MediaItem[]> {
  const byProperty = new Map<string, MediaItem[]>();
  for (const row of rows) {
    const list = byProperty.get(row.propertyId) ?? [];
    list.push(toMedia(row));
    byProperty.set(row.propertyId, list);
  }
  return byProperty;
}

export const MEDIA_ORDER = "m.is_primary DESC, m.sort_order, m.created_at";

export async function findMedia(db: D1Database, mediaId: string): Promise<MediaRow | null> {
  return db
    .prepare(`SELECT ${MEDIA_SELECT} FROM property_media m WHERE m.id = ?`)
    .bind(mediaId)
    .first<MediaRow>();
}

export async function countMedia(db: D1Database, propertyId: string) {
  const row = await db
    .prepare(
      `SELECT SUM(media_type = 'image') AS images, SUM(media_type = 'video') AS videos,
              SUM(is_primary) AS primaries
       FROM property_media WHERE property_id = ?`,
    )
    .bind(propertyId)
    .first<{ images: number | null; videos: number | null; primaries: number | null }>();
  return {
    images: row?.images ?? 0,
    videos: row?.videos ?? 0,
    hasPrimary: (row?.primaries ?? 0) > 0,
  };
}

export async function insertMedia(
  db: D1Database,
  media: Omit<MediaRow, "id" | "sortOrder"> & { sortOrder?: number },
): Promise<MediaItem> {
  const id = newId();
  const now = nowIso();
  await db.batch([
    db
      .prepare(
        `INSERT INTO property_media (id, property_id, r2_key, url, media_type, width, height, alt_text,
                                     is_primary, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?,
                 COALESCE(?, (SELECT COALESCE(MAX(sort_order) + 1, 0) FROM property_media WHERE property_id = ?)),
                 ?)`,
      )
      .bind(
        id,
        media.propertyId,
        media.r2Key,
        media.url,
        media.mediaType,
        media.width,
        media.height,
        media.altText,
        media.isPrimary,
        media.sortOrder ?? null,
        media.propertyId,
        now,
      ),
    db.prepare(`UPDATE properties SET updated_at = ? WHERE id = ?`).bind(now, media.propertyId),
  ]);
  const row = await findMedia(db, id);
  if (!row) throw new Error(`Media ${id} vanished after insert`);
  return toMedia(row);
}

/** Makes this image the cover photo, clearing the previous one in the same transaction. */
export async function setPrimaryMedia(
  db: D1Database,
  mediaId: string,
  propertyId: string,
): Promise<void> {
  await db.batch([
    db
      .prepare(`UPDATE property_media SET is_primary = 0 WHERE property_id = ? AND is_primary = 1`)
      .bind(propertyId),
    db
      .prepare(`UPDATE property_media SET is_primary = 1 WHERE id = ? AND media_type = 'image'`)
      .bind(mediaId),
    db.prepare(`UPDATE properties SET updated_at = ? WHERE id = ?`).bind(nowIso(), propertyId),
  ]);
}

export async function updateMediaDetails(
  db: D1Database,
  mediaId: string,
  fields: { sortOrder?: number | undefined; altText?: string | undefined },
): Promise<void> {
  if (fields.sortOrder === undefined && fields.altText === undefined) return;
  await db
    .prepare(
      `UPDATE property_media SET sort_order = COALESCE(?, sort_order), alt_text = COALESCE(?, alt_text)
       WHERE id = ?`,
    )
    .bind(fields.sortOrder ?? null, fields.altText ?? null, mediaId)
    .run();
}

/** Deletes the row; if it was the cover, the next image becomes the cover. */
export async function deleteMediaRow(db: D1Database, media: MediaRow): Promise<void> {
  const statements = [db.prepare(`DELETE FROM property_media WHERE id = ?`).bind(media.id)];
  if (toBool(media.isPrimary)) {
    statements.push(
      db
        .prepare(
          `UPDATE property_media SET is_primary = 1
           WHERE id = (SELECT id FROM property_media WHERE property_id = ? AND media_type = 'image'
                       ORDER BY sort_order, created_at LIMIT 1)`,
        )
        .bind(media.propertyId),
    );
  }
  statements.push(
    db
      .prepare(`UPDATE properties SET updated_at = ? WHERE id = ?`)
      .bind(nowIso(), media.propertyId),
  );
  await db.batch(statements);
}
