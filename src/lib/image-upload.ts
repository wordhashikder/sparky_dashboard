/** What the server accepts for logos and gallery photos (see `app/services/storage.py`). */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const megabytes = (bytes: number) =>
  `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;

/**
 * Checks a picked file before it is sent and returns a plain-English reason when it
 * cannot be uploaded, or `null` when it can. The server repeats every check; this
 * only makes sure a refusal is never silent and names the file and the fix.
 */
export function checkImage(file: File): string | null {
  const name = `“${file.name}”`;
  if (file.size === 0) return `${name} is empty. Choose another image.`;
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `${name} can't be used: only JPEG, PNG or WebP images are accepted. Save or export it in one of those formats and try again.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `${name} is ${megabytes(file.size)}, and images must be 5 MB or smaller. Resize it, or save it as a JPEG or WebP (usually much smaller than a PNG), and try again.`;
  }
  return null;
}
