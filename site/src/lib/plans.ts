import { getCollection } from 'astro:content';
import { z } from 'astro/zod';
import pricingJson from '@/content/pricing.json';
import type { Plan, Pricing } from '@/lib/quote';

/** Plans for the booking form, in display order. */
export async function bookingPlans(): Promise<Plan[]> {
  return (await getCollection('packages'))
    .filter((p) => !p.data.placeholder)
    .sort((a, b) => a.data.order - b.data.order)
    .map(({ id, data }) => ({
      id,
      name: data.name,
      songPicks: data.songPicks,
      suggestions: data.suggestions,
      maxSuggestions: data.maxSuggestions,
      price: data.price,
    }));
}

const reais = z.number().int().min(0);
const pricingSchema = z.object({
  placeholder: z.boolean(),
  note: z.string().optional(),
  includedDuration: z.string().min(1),
  durations: z.record(z.string(), reais),
  areas: z.record(z.string(), z.object({ sound: reais, speakers: z.number().int().min(1) })),
  regions: z.record(z.string(), reais),
  guaranteedSong: reais,
  margin: z.number().min(0).max(1),
});

/** src/content/pricing.json, checked at build time so a typo fails the build instead of the form. */
export function loadPricing(): Pricing {
  const pricing = pricingSchema.parse(pricingJson);
  if (pricing.placeholder) console.warn('[pricing] pricing.json still has placeholder values; the site shows "Valores de exemplo".');
  return pricing;
}
