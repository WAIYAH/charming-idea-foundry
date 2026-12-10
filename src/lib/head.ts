import { absoluteUrl, SITE_NAME, toJsonLdScript } from "./seo";

type PageHeadInput = {
  title: string;
  description: string;
  /** Path for the canonical URL, e.g. /rentals/embu/kangaru */
  path: string;
  baseUrl: string | undefined;
  image?: string | undefined;
  type?: "website" | "article";
  noindex?: boolean;
  jsonLd?: object[];
};

/** Title, description, canonical, OpenGraph/Twitter and escaped JSON-LD for a route's head(). */
export function pageHead(input: PageHeadInput) {
  const url = input.baseUrl ? absoluteUrl(input.baseUrl, input.path) : undefined;
  const image = input.image && input.baseUrl ? absoluteUrl(input.baseUrl, input.image) : undefined;
  return {
    meta: [
      { title: input.title },
      { name: "description", content: input.description },
      ...(input.noindex ? [{ name: "robots", content: "noindex, nofollow" }] : []),
      { property: "og:title", content: input.title },
      { property: "og:description", content: input.description },
      { property: "og:type", content: input.type ?? "website" },
      ...(url ? [{ property: "og:url", content: url }] : []),
      ...(image
        ? [
            { property: "og:image", content: image },
            { name: "twitter:image", content: image },
          ]
        : []),
    ],
    links: url ? [{ rel: "canonical", href: url }] : [],
    scripts: (input.jsonLd ?? []).map((data) => ({
      type: "application/ld+json",
      children: toJsonLdScript(data),
    })),
  };
}

export const privateHead = (title: string) => ({
  meta: [{ title: `${title} | ${SITE_NAME}` }, { name: "robots", content: "noindex, nofollow" }],
});
