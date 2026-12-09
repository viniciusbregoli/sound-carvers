import { getCollection } from 'astro:content';
import { todayIso } from '@/lib/utils';

export type Show = Awaited<ReturnType<typeof loadShows>>['upcoming'][number];

/**
 * Splits shows at build time. The site is static, so "upcoming" is as of the last build;
 * the deploy rebuilds daily so past shows drop off on their own.
 */
export async function loadShows(now = new Date()) {
  const today = todayIso(now);
  const all = (await getCollection('shows')).map((s) => ({ id: s.id, ...s.data }));
  const upcoming = all.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = all.filter((s) => s.date < today).sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past };
}
