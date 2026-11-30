import { supabase } from "./supabase";

const longest = 2400;

/** The file is not a picture this browser can open (such as some phone formats). */
export class UnreadablePicture extends Error {}

/**
 * Uploads a picture from the person's computer or phone and returns its public address.
 * Camera photos are far larger than the site needs, so they are scaled down first.
 */
export async function uploadPicture(file: File, bucket: "site" | "hero"): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new UnreadablePicture();
  });
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // WebP keeps transparency (logos). Browsers that can't write it give PNG instead.
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new UnreadablePicture())), type, 0.85));
  const path = `${crypto.randomUUID()}.${blob.type.split("/")[1]}`;
  const storage = supabase!.storage.from(bucket);
  const { error } = await storage.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
  if (error) throw error;
  return storage.getPublicUrl(path).data.publicUrl;
}
