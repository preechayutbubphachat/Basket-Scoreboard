export type MediaPresetName = "xs" | "sm" | "md" | "lg";

export type MediaFitMode = "cover" | "contain";

export const IMAGE_PRESETS = {
  xs: { size: 48, quality: 0.8 },
  sm: { size: 96, quality: 0.84 },
  md: { size: 256, quality: 0.85 },
  lg: { size: 512, quality: 0.86 }
} as const;

const MEDIA_PRESET_URL_RE =
  /^((?:https?:\/\/[^/]+)?\/api\/v1\/media\/[^/]+\/[^/]+\/)(?:xs|sm|md|lg|\d+)(\.(?:webp|png|jpe?g))(\?.*)?$/i;

export function resolveMediaPresetUrl(
  src: string | null | undefined,
  preset: MediaPresetName
): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.toLowerCase().endsWith(".svg") ||
    trimmed.toLowerCase().includes(".svg?")
  ) {
    return trimmed;
  }
  const match = trimmed.match(MEDIA_PRESET_URL_RE);
  if (match) {
    return `${match[1]}${preset}${match[2]}${match[3] ?? ""}`;
  }
  return trimmed;
}

function encodeCanvasDataUrl(canvas: HTMLCanvasElement, quality: number): string {
  try {
    const webp = canvas.toDataURL("image/webp", quality);
    if (webp.startsWith("data:image/webp")) {
      return webp;
    }
  } catch {
    // Fallback to PNG below.
  }
  return canvas.toDataURL("image/png");
}

function loadBlobAsDrawable(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file);
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function generateAdaptiveImageVariants(
  file: Blob,
  fit: MediaFitMode = "cover"
): Promise<Record<MediaPresetName, string>> {
  if (typeof document === "undefined") {
    throw new Error("generateAdaptiveImageVariants requires a browser canvas environment.");
  }
  const drawable = await loadBlobAsDrawable(file);
  const srcWidth = "naturalWidth" in drawable ? drawable.naturalWidth : drawable.width;
  const srcHeight = "naturalHeight" in drawable ? drawable.naturalHeight : drawable.height;

  const variants = {} as Record<MediaPresetName, string>;
  try {
    for (const preset of ["xs", "sm", "md", "lg"] as const) {
      const { size, quality } = IMAGE_PRESETS[preset];
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("2D canvas context unavailable.");
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (fit === "cover") {
        const minSide = Math.min(srcWidth, srcHeight);
        const sx = Math.max(0, (srcWidth - minSide) / 2);
        const sy = Math.max(0, (srcHeight - minSide) / 2);
        ctx.drawImage(drawable, sx, sy, minSide, minSide, 0, 0, size, size);
      } else {
        const scale = Math.min(size / Math.max(1, srcWidth), size / Math.max(1, srcHeight));
        const dw = Math.max(1, Math.round(srcWidth * scale));
        const dh = Math.max(1, Math.round(srcHeight * scale));
        const dx = Math.floor((size - dw) / 2);
        const dy = Math.floor((size - dh) / 2);
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(drawable, 0, 0, srcWidth, srcHeight, dx, dy, dw, dh);
      }

      variants[preset] = encodeCanvasDataUrl(canvas, quality);
    }
  } finally {
    if ("close" in drawable && typeof drawable.close === "function") {
      drawable.close();
    }
  }

  return variants;
}
