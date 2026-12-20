// /favicon.ico for clients that never ask for the SVG: a 48px PNG of public/favicon.svg in an ICO wrapper, made at build time.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

export const GET = async () => {
  const png = await sharp(readFileSync('public/favicon.svg')).resize(48, 48).png().toBuffer();
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(1, 4); // one image
  head.writeUInt8(48, 6);
  head.writeUInt8(48, 7);
  head.writeUInt16LE(1, 10); // colour planes
  head.writeUInt16LE(32, 12); // bits per pixel
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18); // image data starts after this header
  return new Response(new Uint8Array(Buffer.concat([head, png])), { headers: { 'Content-Type': 'image/x-icon' } });
};
