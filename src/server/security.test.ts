// @vitest-environment node
import { describe, expect, it } from "vitest";

import { hashPassword, MAX_ITERATIONS, verifyPassword } from "./auth/password";
import { escapeLike, makeSlug, safeEqual } from "./util";

describe("passwords", () => {
  it("verifies the right password and rejects others", async () => {
    const hash = await hashPassword("correct horse battery", 1_000);
    expect(hash).toMatch(/^pbkdf2_sha256\$1000\$/);
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("Correct horse battery", hash)).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPassword("same", 1_000)).not.toBe(await hashPassword("same", 1_000));
  });

  it("refuses malformed hashes and iteration counts Workers can't run", async () => {
    expect(await verifyPassword("x", "plain-text")).toBe(false);
    expect(await verifyPassword("x", `pbkdf2_sha256$${MAX_ITERATIONS + 1}$AAAA$AAAA`)).toBe(false);
  });
});

describe("helpers", () => {
  it("makes URL-safe slugs with a random suffix", () => {
    const slug = makeSlug("Bright Bedsitter near Kangaru Gate! (Wi-Fi)");
    expect(slug).toMatch(/^bright-bedsitter-near-kangaru-gate-wi-fi-[a-z2-9]{6}$/);
    expect(makeSlug("Bright Bedsitter near Kangaru Gate")).not.toBe(
      makeSlug("Bright Bedsitter near Kangaru Gate"),
    );
  });

  it("escapes LIKE wildcards", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });

  it("compares secrets exactly", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});
