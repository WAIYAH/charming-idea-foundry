import { Hono } from "hono";

import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { neighborhoodPath, propertyPath } from "@/lib/seo";

import { publicBaseUrl } from "../../config";
import { listSitemapEntries } from "../../db/properties";
import type { AppBindings } from "../types";

const escapeXml = (text: string) =>
  text.replace(
    /[<>&'"]/g,
    (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[ch]!,
  );

/** Generated sitemap.xml and robots.txt, mounted at the site root. */
export const seoRoutes = new Hono<AppBindings>()
  .get("/sitemap.xml", async (c) => {
    const base = publicBaseUrl(c.env, c.req.url);
    const listings = await listSitemapEntries(c.env.DB);
    const urls: { loc: string; lastmod?: string; changefreq: string; priority: string }[] = [
      { loc: "/", changefreq: "daily", priority: "1.0" },
      ...NEIGHBORHOODS.map((n) => ({
        loc: neighborhoodPath(n.slug),
        changefreq: "daily",
        priority: "0.9",
      })),
      { loc: "/requests", changefreq: "daily", priority: "0.6" },
      { loc: "/services", changefreq: "weekly", priority: "0.5" },
      ...listings.map((l) => ({
        loc: propertyPath(l),
        lastmod: l.updatedAt.slice(0, 10),
        changefreq: "weekly",
        priority: "0.8",
      })),
    ];
    const body = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map(
        (u) =>
          `  <url><loc>${escapeXml(base + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}` +
          `<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
      ),
      "</urlset>",
    ].join("\n");
    return c.body(body, 200, {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    });
  })

  .get("/robots.txt", (c) => {
    const base = publicBaseUrl(c.env, c.req.url);
    return c.text(
      [
        "User-agent: *",
        "Allow: /",
        "Disallow: /dashboard",
        "Disallow: /api/",
        "",
        `Sitemap: ${base}/sitemap.xml`,
        "",
      ].join("\n"),
      200,
      { "cache-control": "public, max-age=86400" },
    );
  });
