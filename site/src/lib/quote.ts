/**
 * Budget simulation for the booking form. Pure and free of Astro imports so it runs in the browser.
 * It is an estimate only: the band sends the final quote after talking to the client.
 */

export type SuggestionMode = 'none' | 'consulta' | 'garantida';

export interface Plan {
  id: string;
  name: string;
  songPicks: number;
  suggestions: SuggestionMode;
  maxSuggestions: number;
  price: number | null;
}

/** src/content/pricing.json */
export interface Pricing {
  placeholder: boolean;
  /** Show length covered by the plan price. */
  includedDuration: string;
  /** Extra fee per show length, keyed by the DURATIONS labels in booking.ts. */
  durations: Record<string, number>;
  /** Space size → sound the band brings when the venue has none, and how many speakers that space needs. Keys are the form options. */
  areas: Record<string, { sound: number; speakers: number }>;
  /** Travel fee per region. Keys are the form options. */
  regions: Record<string, number>;
  /** Per guaranteed song outside the repertoire (plans with suggestions = "garantida"). */
  guaranteedSong: number;
  /** Extra headroom on the upper bound, e.g. 0.1 = +10%. */
  margin: number;
}

export interface QuoteInput {
  duration: string;
  /** "Sim", "Não", "Não sei" or empty. */
  speakers: string;
  /** One of SPEAKER_COUNTS in booking.ts. */
  speakerCount: string;
  area: string;
  region: string;
  /** Songs outside the repertoire the client asked for. */
  suggestions: number;
}

export interface Quote {
  min: number;
  max: number;
  lines: { label: string; value: string }[];
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const money = (reais: number) => brl.format(reais);
const roundUp = (reais: number) => Math.ceil(reais / 50) * 50;

/** One request per line, blank lines ignored. */
export function suggestionList(text: string): string[] {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Speaker counts each SPEAKER_COUNTS answer stands for, as [fewest, most]. */
const SPEAKERS: Record<string, [number, number]> = { '1': [1, 1], '2': [2, 2], '3 ou 4': [3, 4], '5 ou mais': [5, Infinity] };
const range = (min: number, max: number) => (min === max ? `+ ${money(min)}` : min ? `+ ${money(min)} a ${money(max)}` : `até + ${money(max)}`);

/**
 * What the band adds for sound: nothing when the venue's speakers cover the space, half the space's sound fee to
 * reinforce too few speakers, the whole fee when there are none. Unknown answers, and grouped ones that straddle the requirement, widen the range.
 */
function soundRange(pricing: Pricing, input: QuoteInput): { min: number; max: number; label: string } {
  const known = pricing.areas[input.area];
  const fees = known ? [known] : Object.values(pricing.areas);
  const full = { min: Math.min(...fees.map((a) => a.sound)), max: Math.max(...fees.map((a) => a.sound)) };
  const half = (n: number) => Math.round(n / 2);
  if (input.speakers === 'Não') return { ...full, label: 'Som da banda' };
  if (input.speakers === 'Sim') {
    const count = SPEAKERS[input.speakerCount];
    if (count !== undefined && known) {
      const [fewest, most] = count;
      if (fewest >= known.speakers) return { min: 0, max: 0, label: '' };
      if (most >= known.speakers) return { min: 0, max: half(known.sound), label: 'Reforço de som, se precisar' };
      return { min: half(known.sound), max: half(known.sound), label: 'Reforço de som' };
    }
    return { min: 0, max: half(full.max), label: 'Reforço de som, se precisar' };
  }
  return { min: 0, max: full.max, label: 'Som a definir' };
}

export function estimate(plan: Plan, pricing: Pricing, input: QuoteInput): Quote | undefined {
  if (plan.price === null || pricing.placeholder) return;
  let min = plan.price;
  let max = plan.price;
  const lines: Quote['lines'] = [{ label: `Plano ${plan.name} (${pricing.includedDuration})`, value: money(plan.price) }];

  const extra = pricing.durations[input.duration];
  if (extra !== undefined) {
    min += extra;
    max += extra;
    if (extra) lines.push({ label: `Show de ${input.duration}`, value: `+ ${money(extra)}` });
  } else {
    const longest = Math.max(0, ...Object.values(pricing.durations));
    max += longest;
    if (longest) lines.push({ label: 'Duração a definir', value: `até + ${money(longest)}` });
  }

  const sound = soundRange(pricing, input);
  min += sound.min;
  max += sound.max;
  if (sound.max) lines.push({ label: sound.label, value: range(sound.min, sound.max) });

  const travel = pricing.regions[input.region];
  if (travel !== undefined) {
    min += travel;
    max += travel;
    if (travel) lines.push({ label: `Deslocamento (${input.region})`, value: `+ ${money(travel)}` });
  } else {
    const farthest = Math.max(0, ...Object.values(pricing.regions));
    max += farthest;
    if (farthest) lines.push({ label: 'Deslocamento a definir', value: `até + ${money(farthest)}` });
  }

  if (plan.suggestions === 'garantida' && input.suggestions > 0) {
    const n = Math.min(input.suggestions, plan.maxSuggestions);
    const fee = n * pricing.guaranteedSong;
    min += fee;
    max += fee;
    lines.push({ label: n === 1 ? '1 música garantida' : `${n} músicas garantidas`, value: `+ ${money(fee)}` });
  }

  return { min, max: roundUp(max * (1 + pricing.margin)), lines };
}
