import { PlayCircle } from "lucide-react";
import { useState } from "react";

import type { MediaItem } from "@/lib/domain";
import { cn } from "@/lib/utils";

import { MediaImage } from "./listing-card";

/** Video-first gallery: walkthrough on top when there is one, uncropped photos below. */
export function MediaGallery({ media, title }: { media: MediaItem[]; title: string }) {
  const ordered = [
    ...media.filter((m) => m.mediaType === "video"),
    ...media.filter((m) => m.mediaType === "image"),
  ];
  const [activeId, setActiveId] = useState(ordered[0]?.id);
  const active = ordered.find((m) => m.id === activeId) ?? ordered[0];
  const poster = media.find((m) => m.isPrimary)?.url;

  if (!active) return <MediaImage media={null} fallbackAlt={title} className="rounded-2xl" />;

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-border bg-foreground/95">
        {active.mediaType === "video" ? (
          <video
            key={active.id}
            controls
            playsInline
            preload="none"
            poster={poster}
            className="w-full bg-foreground"
            style={{
              aspectRatio:
                active.width && active.height ? `${active.width} / ${active.height}` : "16 / 9",
            }}
            aria-label={active.altText || `Walkthrough video of ${title}`}
          >
            <source src={active.url} />
            Your browser can't play this video.
          </video>
        ) : (
          <MediaImage media={active} fallbackAlt={title} priority className="bg-muted" />
        )}
      </div>
      {ordered.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Photos and videos">
          {ordered.map((item, index) => (
            <li key={item.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setActiveId(item.id)}
                aria-pressed={item.id === active.id}
                aria-label={
                  item.mediaType === "video"
                    ? `Play walkthrough video`
                    : `Show photo ${index + 1}: ${item.altText}`
                }
                className={cn(
                  "relative block w-24 overflow-hidden rounded-lg border-2 focus-visible:outline-2 focus-visible:outline-ring",
                  item.id === active.id ? "border-primary" : "border-transparent",
                )}
              >
                {item.mediaType === "video" ? (
                  <span className="grid aspect-[3/2] place-items-center bg-foreground text-background">
                    <PlayCircle aria-hidden className="size-6" />
                  </span>
                ) : (
                  <img
                    src={item.url}
                    alt=""
                    width={item.width ?? 120}
                    height={item.height ?? 80}
                    loading="lazy"
                    className="aspect-[3/2] w-full bg-muted object-contain"
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
