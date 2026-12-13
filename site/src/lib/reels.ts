import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { existsSync } from 'node:fs';
import { dayParts } from './utils';

const posters = import.meta.glob<ImageMetadata>('/src/assets/photos/reels/*.jpg', { eager: true, import: 'default' });

export async function liveReels() {
  const [entries, songs] = await Promise.all([getCollection('reels'), getCollection('songs')]);
  const tracks = new Map(songs.map(({ id, data }) => [id, data]));
  return entries
    .sort((a, b) => a.data.order - b.data.order)
    .map(({ id, data }) => {
      const track = tracks.get(id);
      if (!track) throw new Error(`Missing song for reel ${id}`);
      const poster = posters[`/src/assets/photos/reels/${id}.jpg`];
      const video = `/media/reels/${id}.mp4`;
      if (!poster || !existsSync(`public${video}`)) throw new Error(`Missing poster or MP4 for ${id}`);
      const { day, month, year } = dayParts(data.date);
      const time = Math.floor(data.duration / 60) + ':' + String(data.duration % 60).padStart(2, '0');
      return { ...data, id, song: track.title, artist: track.artist, poster, video, time, dateLabel: `${day} ${month} ${year}` };
    });
}

export type Reel = Awaited<ReturnType<typeof liveReels>>[number];
