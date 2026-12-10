import { ImagePlus, Loader2, Star, Trash2, Video } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { MediaImage } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { apiFetch, errorMessage, readMediaSize, uploadMedia } from "@/lib/api-client";
import type { ManagedProperty } from "@/lib/domain";

const MB = 1024 * 1024;
const LIMITS = {
  image: { maxBytes: 10 * MB, accept: "image/jpeg,image/png,image/webp" },
  video: { maxBytes: 95 * MB, accept: "video/mp4,video/webm,video/quicktime" },
} as const;

/** Upload uncropped photos and a walkthrough video straight to R2, pick the cover, delete. */
export function MediaManagerDialog({
  property,
  open,
  onOpenChange,
  onChanged,
}: {
  property: ManagedProperty | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const [upload, setUpload] = useState<{ name: string; progress: number } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>, kind: "image" | "video") {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!property) return;
    for (const file of files) {
      // Check size before spending the user's data on an upload the server will refuse.
      if (file.size > LIMITS[kind].maxBytes) {
        toast.error(
          `${file.name} is over ${LIMITS[kind].maxBytes / MB} MB. Try a shorter or 720p video.`,
        );
        continue;
      }
      setUpload({ name: file.name, progress: 0 });
      try {
        const size = await readMediaSize(file);
        await uploadMedia(
          {
            propertyId: property.id,
            kind,
            file,
            ...(size ? { width: size.width, height: size.height } : {}),
          },
          (progress) => setUpload({ name: file.name, progress }),
        );
        toast.success(`${kind === "image" ? "Photo" : "Video"} uploaded.`);
        onChanged();
      } catch (error) {
        toast.error(errorMessage(error));
      }
    }
    setUpload(null);
  }

  async function act(mediaId: string, request: () => Promise<unknown>, success: string) {
    setBusyId(mediaId);
    try {
      await request();
      toast.success(success);
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  const media = property?.media ?? [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Photos & walkthrough video</DialogTitle>
          <DialogDescription>
            {property?.title}. Photos are shown uncropped — shoot in good light and include water,
            gate and access road.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="cta" disabled={Boolean(upload)}>
            <label className="cursor-pointer">
              <ImagePlus /> Add photos
              <input
                type="file"
                accept={LIMITS.image.accept}
                multiple
                className="sr-only"
                onChange={(e) => void handleFiles(e, "image")}
              />
            </label>
          </Button>
          <Button asChild variant="outline" disabled={Boolean(upload)}>
            <label className="cursor-pointer">
              <Video /> Add video (max 95 MB)
              <input
                type="file"
                accept={LIMITS.video.accept}
                className="sr-only"
                onChange={(e) => void handleFiles(e, "video")}
              />
            </label>
          </Button>
        </div>
        {upload ? (
          <div role="status" aria-live="polite" className="space-y-1 text-sm">
            <p>
              Uploading {upload.name}… {Math.round(upload.progress * 100)}%
            </p>
            <Progress value={upload.progress * 100} aria-label="Upload progress" />
          </div>
        ) : null}

        {media.length ? (
          <ul className="grid gap-3 sm:grid-cols-3">
            {media.map((item) => (
              <li key={item.id} className="overflow-hidden rounded-xl border border-border">
                {item.mediaType === "video" ? (
                  <video
                    src={item.url}
                    controls
                    preload="none"
                    className="aspect-video w-full bg-foreground"
                    aria-label={item.altText}
                  />
                ) : (
                  <MediaImage media={item} fallbackAlt={item.altText} />
                )}
                <div className="flex items-center justify-between gap-2 p-2">
                  {item.isPrimary ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-primary-strong">
                      <Star aria-hidden className="size-3.5 fill-current" /> Cover
                    </span>
                  ) : item.mediaType === "image" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === item.id}
                      onClick={() =>
                        act(
                          item.id,
                          () =>
                            apiFetch(`/api/media/${item.id}`, {
                              method: "PATCH",
                              json: { isPrimary: true },
                            }),
                          "Cover photo updated.",
                        )
                      }
                    >
                      Make cover
                    </Button>
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">Video</span>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${item.mediaType === "video" ? "video" : "photo"}`}
                    disabled={busyId === item.id}
                    onClick={() =>
                      act(
                        item.id,
                        () => apiFetch(`/api/media/${item.id}`, { method: "DELETE" }),
                        "Deleted.",
                      )
                    }
                  >
                    {busyId === item.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-muted p-4 text-sm">
            No photos yet. Listings with a video get far more tour bookings.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
