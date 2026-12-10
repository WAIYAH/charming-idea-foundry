import type { CaretakerView, Role, SessionUser } from "@/lib/domain";

import { newId, nowIso, toBool } from "../util";
import { withUniqueGuard } from "./errors";

const SESSION_COLUMNS = `
  u.id, u.full_name AS fullName, u.phone, u.email, u.role, u.is_verified AS isVerified,
  u.landlord_id AS landlordId, u.can_update_vacancy AS canUpdateVacancy,
  u.can_host_tours AS canHostTours`;

type SessionRow = Omit<SessionUser, "isVerified" | "canUpdateVacancy" | "canHostTours"> & {
  isVerified: number;
  canUpdateVacancy: number;
  canHostTours: number;
};

function toSessionUser(row: SessionRow): SessionUser {
  return {
    ...row,
    isVerified: toBool(row.isVerified),
    canUpdateVacancy: toBool(row.canUpdateVacancy),
    canHostTours: toBool(row.canHostTours),
  };
}

/** Active users only: deactivated caretakers lose access on their next request. */
export async function findSessionUser(db: D1Database, id: string): Promise<SessionUser | null> {
  const row = await db
    .prepare(`SELECT ${SESSION_COLUMNS} FROM users u WHERE u.id = ? AND u.is_active = 1`)
    .bind(id)
    .first<SessionRow>();
  return row ? toSessionUser(row) : null;
}

export type LoginCandidate = SessionUser & { passwordHash: string; isActive: boolean };

export async function findLoginCandidate(
  db: D1Database,
  by: { phone: string } | { email: string },
): Promise<LoginCandidate | null> {
  const [column, value] = "phone" in by ? ["u.phone", by.phone] : ["u.email", by.email];
  const row = await db
    .prepare(
      `SELECT ${SESSION_COLUMNS}, u.password_hash AS passwordHash, u.is_active AS isActive
       FROM users u WHERE ${column} = ?`,
    )
    .bind(value)
    .first<SessionRow & { passwordHash: string; isActive: number }>();
  if (!row) return null;
  const { passwordHash, isActive, ...rest } = row;
  return { ...toSessionUser(rest), passwordHash, isActive: toBool(isActive) };
}

export type NewUser = {
  fullName: string;
  phone: string;
  email: string | null;
  role: Role;
  passwordHash: string;
  landlordId?: string | null;
  canUpdateVacancy?: boolean;
  canHostTours?: boolean;
};

export async function createUser(db: D1Database, user: NewUser): Promise<string> {
  const id = newId();
  await withUniqueGuard(
    () =>
      db
        .prepare(
          `INSERT INTO users (id, full_name, phone, email, role, landlord_id, can_update_vacancy,
                              can_host_tours, password_hash, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          user.fullName,
          user.phone,
          user.email,
          user.role,
          user.landlordId ?? null,
          user.canUpdateVacancy === false ? 0 : 1,
          user.canHostTours === false ? 0 : 1,
          user.passwordHash,
          nowIso(),
        )
        .run(),
    [
      {
        column: "users.phone",
        field: "phone",
        message: "An account with this phone number already exists.",
      },
      {
        column: "users.email",
        field: "email",
        message: "An account with this email already exists.",
      },
    ],
  );
  return id;
}

export async function listCaretakers(db: D1Database, landlordId: string): Promise<CaretakerView[]> {
  const { results } = await db
    .prepare(
      `SELECT u.id, u.full_name AS fullName, u.phone, u.is_active AS isActive, u.is_verified AS isVerified,
              u.can_update_vacancy AS canUpdateVacancy, u.can_host_tours AS canHostTours,
              COALESCE((SELECT json_group_array(p.id) FROM properties p WHERE p.caretaker_id = u.id), '[]')
                AS propertyIds
       FROM users u
       WHERE u.role = 'caretaker' AND u.landlord_id = ?
       ORDER BY u.is_active DESC, u.full_name`,
    )
    .bind(landlordId)
    .all<{
      id: string;
      fullName: string;
      phone: string;
      isActive: number;
      isVerified: number;
      canUpdateVacancy: number;
      canHostTours: number;
      propertyIds: string;
    }>();
  return results.map((row) => ({
    ...row,
    isActive: toBool(row.isActive),
    isVerified: toBool(row.isVerified),
    canUpdateVacancy: toBool(row.canUpdateVacancy),
    canHostTours: toBool(row.canHostTours),
    propertyIds: JSON.parse(row.propertyIds) as string[],
  }));
}

/** The caretaker if they belong to this landlord, otherwise null. */
export async function findCaretakerOf(
  db: D1Database,
  landlordId: string,
  caretakerId: string,
): Promise<{ id: string; isActive: boolean } | null> {
  const row = await db
    .prepare(
      `SELECT id, is_active AS isActive FROM users
       WHERE id = ? AND role = 'caretaker' AND landlord_id = ?`,
    )
    .bind(caretakerId, landlordId)
    .first<{ id: string; isActive: number }>();
  return row ? { id: row.id, isActive: toBool(row.isActive) } : null;
}

export async function updateCaretakerFlags(
  db: D1Database,
  caretakerId: string,
  flags: {
    isActive?: boolean | undefined;
    canUpdateVacancy?: boolean | undefined;
    canHostTours?: boolean | undefined;
  },
): Promise<void> {
  const sets: string[] = [];
  const params: number[] = [];
  const columns = {
    isActive: "is_active",
    canUpdateVacancy: "can_update_vacancy",
    canHostTours: "can_host_tours",
  } as const;
  for (const [key, column] of Object.entries(columns) as [keyof typeof columns, string][]) {
    const value = flags[key];
    if (value !== undefined) {
      sets.push(`${column} = ?`);
      params.push(value ? 1 : 0);
    }
  }
  if (!sets.length) return;
  await db
    .prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ? AND role = 'caretaker'`)
    .bind(...params, caretakerId)
    .run();
}

/** Verifies (or un-verifies) a landlord or caretaker. Returns false if no such user. */
export async function setUserVerified(
  db: D1Database,
  userId: string,
  isVerified: boolean,
): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE users SET is_verified = ? WHERE id = ? AND role IN ('landlord', 'caretaker')`)
    .bind(isVerified ? 1 : 0, userId)
    .run();
  return result.meta.changes === 1;
}
