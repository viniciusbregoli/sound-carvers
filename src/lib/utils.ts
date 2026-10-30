import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const TZ = 'America/Sao_Paulo';

/** Shows store dates as YYYY-MM-DD; anchor at noon so no timezone moves them to another day. */
export function parseDay(iso: string): Date {
  return new Date(`${iso}T12:00:00-03:00`);
}

export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
}

export function dayParts(iso: string) {
  const d = parseDay(iso);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, ...o }).format(d);
  return {
    day: fmt({ day: '2-digit' }),
    month: fmt({ month: 'short' }).replace('.', ''),
    weekday: fmt({ weekday: 'long' }),
    year: fmt({ year: 'numeric' }),
    long: fmt({ day: 'numeric', month: 'long' }),
  };
}

/** Lucide/simple-icons SVG strings → sized, decorative markup. */
export function icon(svg: string, className = 'size-5'): string {
  // Only touch the root <svg> tag: inner shapes like <rect> have their own width/height.
  return svg.replace(/<svg[^>]*>/, (tag) =>
    tag
      .replace(/\s(width|height|class)="[^"]*"/g, '')
      .replace('<svg', `<svg class="${className}" aria-hidden="true" focusable="false"`),
  );
}

export function brandIcon(path: string, className = 'size-5'): string {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
}
