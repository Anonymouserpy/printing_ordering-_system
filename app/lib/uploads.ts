import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const DATA_URL = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/;

/**
 * Saves a base64 image data URL to public/uploads before any database
 * transaction starts. Returns the public URL path to store in the database.
 */
export async function saveImage(imageUrl: string, prefix: string): Promise<string> {
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith("/uploads/") || /^https?:\/\//.test(trimmed)) {
    return trimmed;
  }

  const match = DATA_URL.exec(trimmed);
  if (!match) {
    throw new Error("Please select a valid image file.");
  }

  const subtype = match[1].toLowerCase().split("/")[1];
  const ext = subtype === "jpeg" ? "jpg" : subtype.replace(/[^a-z0-9]/g, "") || "png";
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0) {
    throw new Error("The selected image is empty.");
  }

  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  const filename = `${prefix}-${Date.now()}-${randomUUID()}.${ext}`;
  await writeFile(path.join(dir, filename), buffer);
  return `/uploads/${filename}`;
}
