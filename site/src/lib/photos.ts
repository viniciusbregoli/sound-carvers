import type { ImageMetadata } from 'astro';

/**
 * Member photos live in src/assets/photos/members/<member-id>.jpg so astro:assets can resize and re-encode them
 * at build time. Any of .jpg/.jpeg/.png/.webp/.avif works. A missing file just means the placeholder stays.
 * The live band shots are listed in lib/live-photos.ts.
 */
const files = import.meta.glob<ImageMetadata>('/src/assets/photos/members/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});

const byFolder = (folder: 'members') => {
  const map = new Map<string, ImageMetadata>();
  for (const [path, image] of Object.entries(files)) {
    const match = path.match(new RegExp(`/${folder}/([^/]+)\\.[a-z]+$`, 'i'));
    if (match) map.set(match[1].toLowerCase(), image);
  }
  return map;
};
const members = byFolder('members');

/** Strips an optional extension so both "vini" and "vini.jpg" find src/assets/photos/members/vini.jpg. */
const key = (name: string) => name.replace(/\.[a-z]+$/i, '').toLowerCase();

export const memberPhoto = (id: string, file?: string) => members.get(key(file ?? id));

export { focusClass } from './focus';
