// 180px home-screen icon from public/favicon.svg, made at build time. Square corners: iOS rounds them itself.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

export const GET = async () => {
  const svg = readFileSync('public/favicon.svg', 'utf8').replace(' rx="14"', '');
  const png = await sharp(Buffer.from(svg), { density: 300 }).resize(180, 180).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
