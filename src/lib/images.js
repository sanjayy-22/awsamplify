const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_EDGE = 560;
const MIN_EDGE = 200;
const QUALITY = 0.72;

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function isImageFile(file) {
  return Boolean(file && ALLOWED_TYPES.has(file.type));
}

/**
 * Accepts only a real JPG/PNG/WebP photo of the book, shrinks it to a small
 * JPEG data URL, and re-encodes through a canvas (which drops EXIF, including
 * GPS and camera metadata).
 */
export async function fileToPhotoDataUrl(file) {
  if (!file) throw new Error("Choose a photo of the book.");
  if (!isImageFile(file)) {
    throw new Error("Only JPG, PNG or WebP photos are accepted.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That photo is over 8 MB. Choose a smaller one.");
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file is not a readable image.");
  }

  if (Math.min(bitmap.width, bitmap.height) < MIN_EDGE) {
    bitmap.close?.();
    throw new Error("That image is too small to show the book. Use a photo at least 200 px wide.");
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close?.();
    throw new Error("This browser could not process the photo.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
  if (dataUrl.length > 400000) {
    throw new Error("That photo is still too large after squeezing. Try another.");
  }
  return dataUrl;
}

export function splitDataUrl(dataUrl) {
  const match = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl || "");
  if (!match) throw new Error("The photo is not in a format the model accepts.");
  return { mimeType: match[1], data: match[2] };
}
