import type { HowIWork } from '@/content/schema';
import { mediaUrl } from '@/shared/media';

export type WallImage = Pick<Extract<HowIWork['wall']['tiles'][number], { kind: 'image' }>['image'], 'key' | 'widths' | 'width' | 'avif'>;
export type WallTile = HowIWork['wall']['tiles'][number];

export const wallSrcset = (im: WallImage, ext: 'webp' | 'avif' = 'webp'): string =>
  im.widths.map((w) => `${mediaUrl(`${im.key}-${w}.${ext}`)} ${w}w`).join(', ');

export const wallSrc = (im: WallImage): string => mediaUrl(`${im.key}-${im.widths.at(-1) ?? im.width}.webp`);

/** A tile's rendered width: four columns above 1100 px, two above 640 px, one below. */
export const tileSizes = (span: WallTile['span']): string => {
  if (span === 'w3') return '(max-width:1100px) 100vw, 75vw';
  if (span === 'w2') return '(max-width:1100px) 100vw, 50vw';
  return '(max-width:640px) 100vw, (max-width:1100px) 50vw, 25vw';
};
