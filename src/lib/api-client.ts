import type { ApiErrorBody, MediaItem } from "./domain";

/** An API failure with the server's message, safe to show in a toast. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

const OFFLINE_MESSAGE = "You seem to be offline. Check your connection and try again.";

async function toError(response: Response): Promise<ApiRequestError> {
  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
  return new ApiRequestError(
    response.status,
    body?.error.code ?? `HTTP_${response.status}`,
    body?.error.message ?? "Something went wrong. Please try again.",
    body?.error.fields,
  );
}

/** Same-origin JSON call to the Hono API; throws ApiRequestError on failure. */
export async function apiFetch<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; json?: unknown } = {},
): Promise<T> {
  const hasBody = options.json !== undefined;
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? (hasBody ? "POST" : "GET"),
      credentials: "same-origin",
      ...(hasBody
        ? { headers: { "content-type": "application/json" }, body: JSON.stringify(options.json) }
        : {}),
    });
  } catch {
    throw new ApiRequestError(0, "NETWORK", OFFLINE_MESSAGE);
  }
  if (!response.ok) throw await toError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

/**
 * Streams a file to R2 through /api/media/upload. Uses XMLHttpRequest because fetch can't
 * report upload progress, which matters for walkthrough videos on slow connections.
 */
export function uploadMedia(
  params: {
    propertyId: string;
    kind: "image" | "video";
    file: File;
    width?: number;
    height?: number;
    alt?: string;
  },
  onProgress: (fraction: number) => void,
): Promise<MediaItem> {
  const query = new URLSearchParams({ propertyId: params.propertyId, kind: params.kind });
  if (params.width) query.set("width", String(params.width));
  if (params.height) query.set("height", String(params.height));
  if (params.alt) query.set("alt", params.alt);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/media/upload?${query}`);
    xhr.setRequestHeader("content-type", params.file.type);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      const response = new Response(xhr.responseText, { status: xhr.status });
      if (xhr.status >= 200 && xhr.status < 300) resolve(response.json() as Promise<MediaItem>);
      else toError(response).then(reject, reject);
    };
    xhr.onerror = () => reject(new ApiRequestError(0, "NETWORK", OFFLINE_MESSAGE));
    xhr.send(params.file);
  });
}

/** Reads the natural size of a photo or video so the page can reserve space (no layout shift). */
export async function readMediaSize(file: File): Promise<{ width: number; height: number } | null> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("image/")) {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }
    const video = document.createElement("video");
    video.preload = "metadata";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Unreadable video"));
    });
    return { width: video.videoWidth, height: video.videoHeight };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
