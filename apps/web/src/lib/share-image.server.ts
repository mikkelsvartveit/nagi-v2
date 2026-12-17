import sharp from "sharp";

import logoSvg from "../../public/favicon.svg?raw";
import { SHARE_IMAGE } from "./media.ts";
import { readMedia } from "./media.server.ts";
import type { PostImage } from "./types.ts";

const BORDER = 14;
const SHADOW = 36;

// Back-to-front placement of up to three photos, fanned like a small stack of prints.
const LAYOUTS: { box: number; angle: number; dx: number; dy: number }[][] = [
  [{ box: 540, angle: 0, dx: 0, dy: -4 }],
  [
    { box: 430, angle: 6, dx: 110, dy: 0 },
    { box: 460, angle: -4, dx: -90, dy: 6 },
  ],
  [
    { box: 400, angle: 8, dx: 190, dy: 6 },
    { box: 410, angle: -7, dx: -180, dy: 10 },
    { box: 450, angle: -1, dx: 0, dy: 0 },
  ],
];

/** Photo with a white print border and soft drop shadow, rotated, as a transparent PNG. */
async function print(photo: Buffer, box: number, angle: number) {
  const { data, info } = await sharp(photo)
    .resize(box - 2 * BORDER, box - 2 * BORDER, { fit: "inside" })
    .extend({ top: BORDER, bottom: BORDER, left: BORDER, right: BORDER, background: "#fff" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const w = info.width + 2 * SHADOW;
  const h = info.height + 2 * SHADOW;
  const shadow = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <filter id="s"><feGaussianBlur stdDeviation="14"/></filter>
    <rect x="${SHADOW}" y="${SHADOW + 10}" width="${info.width}" height="${info.height}" fill="#000" fill-opacity="0.45" filter="url(#s)"/>
  </svg>`;
  const flat = await sharp(Buffer.from(shadow))
    .composite([{ input: data, left: SHADOW, top: SHADOW }])
    .png()
    .toBuffer();
  return sharp(flat)
    .rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer({ resolveWithObject: true });
}

export async function renderShareImage(images: PostImage[]) {
  const photos = (await Promise.all(images.slice(0, 3).map((i) => readMedia(i.key)))).filter(
    (p) => p !== null,
  );
  if (photos.length === 0) return null;
  const { width, height } = SHARE_IMAGE;

  const background = await sharp(photos[0])
    .resize(width, height, { fit: "cover" })
    .blur(40)
    .modulate({ brightness: 0.6, saturation: 1.2 })
    .toBuffer();

  const layout = LAYOUTS[photos.length - 1];
  // The first photo goes on top, so draw the stack in reverse.
  const prints = await Promise.all(
    layout.map(({ box, angle }, i) => print(photos[layout.length - 1 - i], box, angle)),
  );
  const logoSize = 64;
  const logo = await sharp(Buffer.from(logoSvg)).resize(logoSize, logoSize).png().toBuffer();

  return sharp(background)
    .composite([
      ...prints.map(({ data, info }, i) => ({
        input: data,
        left: Math.round((width - info.width) / 2 + layout[i].dx),
        top: Math.round((height - info.height) / 2 + layout[i].dy),
      })),
      { input: logo, left: width - logoSize - 28, top: height - logoSize - 28 },
    ])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}
