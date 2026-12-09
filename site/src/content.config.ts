import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';
import { parseFocus } from './lib/focus';

/** Marks seed data that must be replaced before launch; such items render with an "exemplo" badge. */
const placeholder = z.boolean().default(false);

/** Photo focal point, like CSS object-position: "50% 30%" (x y) or a keyword ("top", "bottom left"). */
const focus = z
  .string()
  .refine((v) => parseFocus(v) !== undefined, { message: 'Use "X% Y%" (e.g. "50% 30%") or top/bottom/left/right/center' })
  .optional();

const songs = defineCollection({
  loader: file('src/content/songs.json'),
  schema: z.object({
    title: z.string().min(1),
    artist: z.string().min(1),
    origin: z.enum(['nacional', 'internacional']),
    year: z.number().int().min(1950).max(2100),
    featured: z.boolean().default(false),
    /** File name in public/covers/ */
    cover: z.string().optional(),
  }),
});

const shows = defineCollection({
  loader: file('src/content/shows.json'),
  schema: z.object({
    date: z.iso.date(),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    venue: z.string().min(1),
    neighbourhood: z.string().optional(),
    city: z.string().default('Curitiba'),
    state: z.string().length(2).default('PR'),
    /** Private bookings show as "Evento fechado" without venue details. */
    private: z.boolean().default(false),
    url: z.url().optional(),
    placeholder,
  }),
});

const members = defineCollection({
  loader: file('src/content/members.json'),
  schema: z.object({
    name: z.string().min(1),
    role: z.string().min(1),
    bio: z.string().default(''),
    /** File in src/assets/photos/members/. Defaults to the member id (vini → vini.jpg). */
    photo: z.string().optional(),
    focus,
    order: z.number().int(),
    placeholder,
  }),
});

const packages = defineCollection({
  loader: file('src/content/packages.json'),
  schema: z.object({
    name: z.string().min(1),
    lineup: z.string(),
    duration: z.string(),
    sound: z.string(),
    idealFor: z.string(),
    highlights: z.array(z.string()).default([]),
    order: z.number().int(),
    placeholder,
  }),
});

const faq = defineCollection({
  loader: file('src/content/faq.json'),
  schema: z.object({ question: z.string(), answer: z.string(), order: z.number().int(), placeholder }),
});

const reels = defineCollection({
  loader: file('src/content/reels.json'),
  schema: z.object({
    song: z.string(),
    artist: z.string(),
    /** Encoded files in public/media/reels/ (scripts/encode-media.sh). Absent = "em breve" card. */
    video: z.string().optional(),
    poster: z.string().optional(),
    instagram: z.url().optional(),
    order: z.number().int(),
  }),
});

const originals = defineCollection({
  loader: file('src/content/originals.json'),
  schema: z.object({
    title: z.string(),
    blurb: z.string().default(''),
    status: z.enum(['em-breve', 'lancada']),
    spotify: z.url().optional(),
    youtube: z.url().optional(),
    order: z.number().int(),
  }),
});

const testimonials = defineCollection({
  loader: file('src/content/testimonials.json'),
  schema: z.object({
    quote: z.string(),
    author: z.string(),
    context: z.string(),
    order: z.number().int(),
  }),
});

/**
 * Band shots in src/assets/photos/band/<id>.jpg. The id picks the spot:
 * "hero" is the print in the hero collage, "group" the banner above the members, anything else the gallery.
 */
const bandPhotos = defineCollection({
  loader: file('src/content/band-photos.json'),
  schema: z.object({
    alt: z.string().min(1),
    focus,
    caption: z.string().optional(),
    order: z.number().int().default(0),
  }),
});

const venues = defineCollection({
  loader: file('src/content/venues.json'),
  schema: z.object({ name: z.string(), neighbourhood: z.string().optional(), placeholder }),
});

export const collections = { songs, shows, members, packages, faq, reels, originals, testimonials, venues, bandPhotos };
