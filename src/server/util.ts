/** UTC ISO-8601 with milliseconds — the same shape SQLite's strftime('%Y-%m-%dT%H:%M:%fZ') makes. */
export function nowIso(date = new Date()): string {
  return date.toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}

const SLUG_SUFFIX_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** "Bright Bedsitter near Kangaru Gate!" -> "bright-bedsitter-near-kangaru-gate-x7k2qa" */
export function makeSlug(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/, "");
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const suffix = Array.from(
    bytes,
    (b) => SLUG_SUFFIX_ALPHABET[b % SLUG_SUFFIX_ALPHABET.length],
  ).join("");
  return `${base || "home"}-${suffix}`;
}

/** Escapes % and _ for a LIKE pattern used with ESCAPE '\'. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export const toBool = (value: unknown): boolean => value === 1 || value === true;

/** Constant-time string comparison for secrets (avoids leaking length-matching prefixes). */
export function safeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

const BOT_PATTERN = /bot|crawler|spider|crawling|slurp|facebookexternalhit|whatsapp|preview/i;

/** Search engines and link previews shouldn't count as listing views. */
export function isBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_PATTERN.test(userAgent);
}
