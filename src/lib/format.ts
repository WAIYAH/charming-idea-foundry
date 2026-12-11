const kesFormatter = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

/** "KES 6,500" */
export function formatKes(amount: number): string {
  return `KES ${kesFormatter.format(amount)}`;
}

/** "KES 6,500/mo" */
export function formatRent(amount: number): string {
  return `${formatKes(amount)}/mo`;
}

const NAIROBI = "Africa/Nairobi";

/** "Sat, 13 Dec, 10:30 am" in East Africa Time, regardless of the viewer's timezone. */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: NAIROBI,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** "13 Dec 2026" */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: NAIROBI,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

/**
 * Normalises a Kenyan mobile number to the 2547XXXXXXXX / 2541XXXXXXXX format Daraja expects.
 * Accepts 0712 345 678, +254 712 345 678, 254712345678 and 712345678. Returns null otherwise.
 */
export function normalizeKenyanPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  const match = /^(?:254|0)?([17]\d{8})$/.exec(digits);
  return match ? `254${match[1]}` : null;
}

/** "254712345678" -> "0712 345 678" */
export function formatPhone(phone: string): string {
  const local = phone.startsWith("254") ? `0${phone.slice(3)}` : phone;
  return local.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/** Up to two initials for an avatar, e.g. "Mercy Wanjiku" → "MW". */
export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((part) => part?.charAt(0).toUpperCase() ?? "").join("");
}

export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
