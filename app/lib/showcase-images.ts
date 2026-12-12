/** Must match the backend's /client-showcase/admin/images limits. */
export const SHOWCASE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const SHOWCASE_IMAGE_ACCEPT = SHOWCASE_IMAGE_TYPES.join(",");
export const SHOWCASE_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** Images within `maxSide` and under this size go up untouched. */
const KEEP_ORIGINAL_BYTES = 1.5 * 1024 * 1024;

/**
 * Scales a large image down in the browser and re-encodes it as WebP, so a
 * full-size screenshot fits the 2 MB upload limit. Returns the original file
 * when it is already small enough, or when the browser can't decode or encode
 * it; the server checks the limit either way.
 */
export async function fitImageForUpload(file: File, maxSide: number): Promise<File> {
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= KEEP_ORIGINAL_BYTES) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.86),
    );
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } finally {
    bitmap.close();
  }
}
