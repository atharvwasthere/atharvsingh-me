import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { mediaUrl } from '@/shared/media';

// Local preview only: with PUBLIC_PHOTOS=local, an un-uploaded photo shows the handoff copy that `npm run media:local` put in .media/photos/.
const enabled = import.meta.env.PUBLIC_PHOTOS === 'local';

export const localPhoto = (id: string): string | null =>
  enabled && existsSync(join(process.cwd(), '.media/photos', `${id}.webp`)) ? mediaUrl(`photos/${id}.webp`) : null;
