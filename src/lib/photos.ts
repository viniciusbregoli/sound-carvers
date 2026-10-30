import type { ImageMetadata } from 'astro';

/**
 * Band photos live in src/assets/photos/ so astro:assets can resize and re-encode them at build time:
 *   members/<member-id>.jpg   one portrait per member (id from members.json)
 *   band/<photo-id>.jpg       band shots described in band-photos.json
 * Any of .jpg/.jpeg/.png/.webp/.avif works. A missing file just means the placeholder stays.
 */
const files = import.meta.glob<ImageMetadata>('/src/assets/photos/{members,band}/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});

const byFolder = (folder: 'members' | 'band') => {
  const map = new Map<string, ImageMetadata>();
  for (const [path, image] of Object.entries(files)) {
    const match = path.match(new RegExp(`/${folder}/([^/]+)\\.[a-z]+$`, 'i'));
    if (match) map.set(match[1].toLowerCase(), image);
  }
  return map;
};
const members = byFolder('members');
const band = byFolder('band');

/** Strips an optional extension so both "vini" and "vini.jpg" find src/assets/photos/members/vini.jpg. */
const key = (name: string) => name.replace(/\.[a-z]+$/i, '').toLowerCase();

export const memberPhoto = (id: string, file?: string) => members.get(key(file ?? id));
export const bandPhoto = (id: string) => band.get(key(id));
export const bandPhotoIds = () => [...band.keys()];

export { focusClass } from './focus';
