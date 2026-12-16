// Month calendar for the booking form. Taken dates (shows already on the band's calendar) and past days are disabled.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });
const dayName = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

// Dates are YYYY-MM-DD strings; UTC arithmetic keeps them free of the visitor's timezone.
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => toIso(new Date(toDate(iso).getTime() + n * 86_400_000));
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const monthOf = (iso: string) => iso.slice(0, 7);
const shiftMonth = (month: string, n: number) => {
  const d = toDate(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return toIso(d).slice(0, 7);
};

export default function DatePicker(props: {
  labelId: string;
  value: string;
  today: string;
  busy: ReadonlySet<string>;
  invalid?: boolean;
  describedBy?: string;
  onChange: (iso: string) => void;
}) {
  const { value, today, busy } = props;
  const [month, setMonth] = useState(monthOf(value || today));
  const [cursor, setCursor] = useState(value);
  const pendingFocus = useRef<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const firstMonth = monthOf(today);
  const lastMonth = shiftMonth(firstMonth, 12);

  useEffect(() => {
    if (!pendingFocus.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${pendingFocus.current}"]`)?.focus();
    pendingFocus.current = null;
  }, [month]);

  const first = toDate(`${month}-01`);
  const lead = first.getUTCDay();
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const available = (iso: string) => iso >= today && !busy.has(iso);
  const tabStop = [cursor, value, ...days].find((iso) => monthOf(iso) === month && available(iso));

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = (e.target as HTMLElement).dataset.day;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!from || !step) return;
    e.preventDefault();
    let to = addDays(from, step);
    while (to >= today && monthOf(to) <= lastMonth && busy.has(to)) to = addDays(to, step);
    if (to < today || monthOf(to) > lastMonth) return;
    if (monthOf(to) === month) {
      grid.current?.querySelector<HTMLButtonElement>(`[data-day="${to}"]`)?.focus();
    } else {
      pendingFocus.current = to;
      setMonth(monthOf(to));
    }
  };

  return (
    <div
      role="group"
      aria-labelledby={props.labelId}
      aria-describedby={props.describedBy}
      className={cn('border bg-obsidian/80 p-3 sm:p-4', props.invalid ? 'border-red-400' : 'border-bronze/25')}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="round-control size-10 disabled:opacity-30"
          aria-label="Mês anterior"
          disabled={month <= firstMonth}
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <p className="display text-2xl italic sm:text-3xl" aria-live="polite">
          {title(monthName.format(first))} <span className="text-bronze">{first.getUTCFullYear()}</span>
        </p>
        <button
          type="button"
          className="round-control size-10 disabled:opacity-30"
          aria-label="Próximo mês"
          disabled={month >= lastMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 border-b border-bronze/20 pb-1 text-center font-mono text-[0.6875rem] text-stone uppercase" aria-hidden="true">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div ref={grid} className="mt-2 grid grid-cols-7 gap-1" onKeyDown={move}>
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} aria-hidden="true" />
        ))}
        {days.map((iso) => {
          const past = iso < today;
          const taken = busy.has(iso);
          const selected = iso === value;
          return (
            <button
              key={iso}
              type="button"
              data-day={iso}
              data-busy={taken || undefined}
              tabIndex={iso === tabStop ? 0 : -1}
              disabled={!available(iso)}
              onFocus={() => setCursor(iso)}
              aria-pressed={selected}
              aria-label={`${dayName.format(toDate(iso))}${taken ? ', ocupado' : ''}${iso === today ? ', hoje' : ''}`}
              onClick={() => props.onChange(iso)}
              className={cn(
                'h-10 text-sm sm:h-11 tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-bronze-hot',
                selected ? 'bg-bronze font-semibold text-obsidian' : 'enabled:hover:bg-graphite-2 disabled:cursor-default',
                past && 'text-stone/35',
                taken && 'text-stone/70 line-through decoration-bronze',
                iso === today && !selected && 'ring-1 ring-bronze/60 ring-inset',
              )}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="mt-3 border-t border-bronze/20 pt-3 text-xs text-stone" aria-live="polite">
        {!tabStop ? 'Não há datas livres neste mês.' : 'Datas riscadas já estão ocupadas.'}
        {tabStop && <span className="mt-1 block [@media(pointer:coarse)]:hidden">Use as setas para navegar e <kbd className="text-bronze">Enter</kbd> para escolher.</span>}
      </p>
    </div>
  );
}
