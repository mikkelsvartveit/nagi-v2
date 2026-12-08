import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";

import type { DB } from "../db/index.ts";
import { posts } from "../db/schema.ts";
import type { PostImage } from "./types.ts";

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_POST_IMAGES = 10;

const NAME_PATTERN = /^[a-f0-9]{32}(-thumb)?$/;

function uploadsDir() {
  return process.env.UPLOADS_DIR ?? "data/uploads";
}

async function write(file: string, data: Buffer) {
  await mkdir(uploadsDir(), { recursive: true });
  await writeFile(join(uploadsDir(), file), data);
}

const newKey = () => randomBytes(16).toString("hex");

// Re-encoding strips EXIF (including GPS) and applies orientation.
export async function savePostImage(input: Buffer): Promise<PostImage> {
  const key = newKey();
  const full = await sharp(input, { animated: true })
    .rotate()
    .resize({ width: 1080, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const thumb = await sharp(input).rotate().resize(200, 200).webp({ quality: 75 }).toBuffer();
  await write(`${key}.webp`, full);
  await write(`${key}-thumb.webp`, thumb);
  return { key, ...(await imageSize(full)) };
}

async function imageSize(data: Buffer) {
  const { width, height, pageHeight } = await sharp(data).metadata();
  // Animated images report the height of all frames stacked.
  return { width: width ?? 0, height: pageHeight ?? height ?? 0 };
}

// Fills in sizes for images stored before dimensions were tracked (see migration 0001).
export async function backfillImageSizes(db: DB) {
  const rows = db.select({ id: posts.id, images: posts.images }).from(posts).all();
  for (const row of rows) {
    if (row.images.every((i) => i.width > 0)) continue;
    const images = await Promise.all(
      row.images.map(async (i) => {
        if (i.width > 0) return i;
        const data = await readMedia(i.key);
        return data ? { key: i.key, ...(await imageSize(data)) } : i;
      }),
    );
    db.update(posts).set({ images }).where(eq(posts.id, row.id)).run();
  }
}

export async function saveAvatar(input: Buffer) {
  const key = newKey();
  const avatar = await sharp(input).rotate().resize(320, 320).webp({ quality: 82 }).toBuffer();
  await write(`${key}.webp`, avatar);
  return key;
}

export async function deleteMedia(keys: string[]) {
  await Promise.all(
    keys.flatMap((key) =>
      [`${key}.webp`, `${key}-thumb.webp`].map((file) =>
        rm(join(uploadsDir(), file), { force: true }),
      ),
    ),
  );
}

export async function readMedia(name: string) {
  if (!NAME_PATTERN.test(name)) return null;
  return readFile(join(uploadsDir(), `${name}.webp`)).catch(() => null);
}
