const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_EDGE = 560;
const QUALITY = 0.72;

export function isImageFile(file) {
  return Boolean(file && file.type.startsWith("image/"));
}

/** Shrinks a chosen photo to a JPEG data URL small enough to store in a row. */
export async function fileToPhotoDataUrl(file) {
  if (!isImageFile(file)) throw new Error("Choose a JPG, PNG or WebP photo.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("That photo is over 8 MB. Choose a smaller one.");

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not process the photo.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const dataUrl = canvas.toDataURL("image/jpeg", QUALITY);
  if (dataUrl.length > 400000) throw new Error("That photo is still too large after squeezing. Try another.");
  return dataUrl;
}

export function splitDataUrl(dataUrl) {
  const match = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl || "");
  if (!match) throw new Error("The photo is not in a format the model accepts.");
  return { mimeType: match[1], data: match[2] };
}
