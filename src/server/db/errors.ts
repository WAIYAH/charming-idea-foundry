import { ApiError } from "../http";

/** Maps a D1 UNIQUE violation on the given column to a 409 the client can show. */
export async function withUniqueGuard<T>(
  work: () => Promise<T>,
  rules: { column: string; message: string; field?: string }[],
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    if (text.includes("UNIQUE constraint failed")) {
      const rule = rules.find((r) => text.includes(r.column));
      if (rule) {
        throw new ApiError(
          409,
          "DUPLICATE",
          rule.message,
          rule.field ? { [rule.field]: rule.message } : undefined,
        );
      }
    }
    throw error;
  }
}
