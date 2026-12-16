// Booking form (layout re-implemented from 21st.dev meschacirung/contact-form, fields rewritten for bookers).
import { useEffect, useId, useMemo, useState, type ChangeEvent, type SubmitEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { siWhatsapp } from 'simple-icons';
import DatePicker from '@/components/DatePicker';
import SongPicker, { type PickableSong } from '@/components/SongPicker';
import {
  AGES,
  CROWD_GENRES,
  DURATIONS,
  EVENT_TYPES,
  SPEAKER_COUNTS,
  YES_NO,
  bookingMessage,
  emptyBooking,
  maskPhone,
  validateBooking,
  type BookingErrors,
  type BookingRequest,
} from '@/lib/booking';
import { estimate, money, suggestionList, type Plan, type Pricing } from '@/lib/quote';
import { site, whatsappUrl } from '@/site';
import { cn, todayIso } from '@/lib/utils';

/** Where the setlist app answers /api/public/*. Empty = same origin (Caddy proxies it). */
const API = (import.meta.env.PUBLIC_SETLIST_API ?? '').replace(/\/$/, '');

const inputClass =
  'block w-full min-w-0 border border-bronze/25 bg-obsidian/80 px-3.5 py-3 text-base text-bone placeholder:text-stone/60 transition-colors focus:border-bronze-hot aria-[invalid=true]:border-red-400';
const legendClass = 'mb-4 flex items-baseline gap-3 font-mono text-[0.6875rem] font-medium tracking-[0.16em] text-bone uppercase';

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={siWhatsapp.path} />
    </svg>
  );
}

function Field(props: { id: string; label: string; hint?: string; error?: string; optional?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={props.className}>
      <label htmlFor={props.id} className="mb-1.5 flex items-baseline justify-between gap-3 font-mono text-[0.6875rem] tracking-[0.16em] text-bone uppercase">
        <span>{props.label}</span>
        {props.optional && <span className="text-stone">opcional</span>}
      </label>
      {props.children}
      <Help id={props.id} hint={props.hint} error={props.error} />
    </div>
  );
}

function Help(props: { id: string; hint?: string; error?: string }) {
  if (props.error)
    return (
      <p id={`${props.id}-error`} className="mt-1.5 text-sm text-red-300">
        {props.error}
      </p>
    );
  return props.hint ? (
    <p id={`${props.id}-hint`} className="mt-1.5 text-xs text-stone">
      {props.hint}
    </p>
  ) : null;
}

function Select(props: { id: string; value: string; options: readonly string[]; placeholder: string; required?: boolean; invalid?: boolean; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <select
        id={props.id}
        name={props.id}
        value={props.value}
        aria-required={props.required || undefined}
        aria-invalid={props.invalid || undefined}
        aria-describedby={props.invalid ? `${props.id}-error` : undefined}
        onChange={(e) => props.onChange(e.target.value)}
        className={cn(inputClass, 'appearance-none pr-10', !props.value && 'text-stone')}
      >
        <option value="">{props.placeholder}</option>
        {props.options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-stone" aria-hidden="true" />
    </div>
  );
}

function planSummary(p: Plan): string {
  const picks = p.songPicks ? `Escolha até ${p.songPicks} músicas do repertório` : 'A banda monta o setlist';
  if (p.suggestions === 'garantida') return `${picks} e até ${p.maxSuggestions} fora dele, com garantia`;
  if (p.suggestions === 'consulta') return `${picks} e sugira outras, sem garantia`;
  return picks;
}

type Availability = { state: 'loading' } | { state: 'ready'; today: string; busy: Set<string> } | { state: 'error' };

function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export default function BookingForm(props: { plans: Plan[]; pricing: Pricing | null; areas: string[]; regions: string[]; songs: PickableSong[] }) {
  const { plans, pricing, areas, regions, songs } = props;
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const [req, setReq] = useState<BookingRequest>({ ...emptyBooking, plan: plans[0]?.id ?? '' });
  const [errors, setErrors] = useState<BookingErrors>({});
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [availability, setAvailability] = useState<Availability>({ state: 'loading' });

  const today = availability.state === 'ready' ? availability.today : todayIso();
  const plan = plans.find((p) => p.id === req.plan);
  const outsideCapital = !!req.region && req.region !== regions[0];

  useEffect(() => {
    let live = true;
    fetch(`${API}/api/public/availability`, { signal: AbortSignal.timeout(8000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (!isDay(data?.today) || !Array.isArray(data.busy) || !data.busy.every(isDay)) throw new Error('Invalid availability');
        if (live) setAvailability({ state: 'ready', today: data.today, busy: new Set(data.busy) });
      })
      .catch(() => live && setAvailability({ state: 'error' }));
    return () => {
      live = false;
    };
  }, []);

  const set = <K extends keyof BookingRequest>(key: K, value: BookingRequest[K]) => {
    setReq((r) => ({ ...r, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const choosePlan = (next: Plan) => {
    setReq((r) => ({
      ...r,
      plan: next.id,
      picks: r.picks.slice(0, next.songPicks),
      suggestions: next.suggestions === 'none' ? '' : r.suggestions,
    }));
    setErrors((e) => ({ ...e, plan: undefined, picks: undefined, suggestions: undefined }));
  };
  const text = (key: keyof BookingRequest) => ({
    id: id(key),
    name: key,
    value: req[key] as string,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `${id(key)}-error` : undefined,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value),
    className: inputClass,
  });

  const suggestions = suggestionList(req.suggestions);
  const quote = plan && pricing
    ? estimate(plan, pricing, {
        duration: req.duration,
        speakers: req.speakers,
        speakerCount: req.speakerCount,
        area: req.area,
        region: req.region,
        suggestions: suggestions.length,
      })
    : undefined;
  const songSection = !!plan && (plan.songPicks > 0 || plan.suggestions !== 'none');
  const step = (n: number) => String(n + (songSection || n < 4 ? 0 : -1)).padStart(2, '0');
  const estimateText = quote ? (quote.min === quote.max ? money(quote.min) : `${money(quote.min)} a ${money(quote.max)}`) : '';
  const ctx = useMemo(
    () => ({
      plan,
      dateUnverified: availability.state === 'error',
      pickTitles: req.picks.map((pick) => songs.find((s) => s.id === pick)).filter((s) => !!s).map((s) => `${s.title} – ${s.artist}`),
      estimate: estimateText,
    }),
    [plan, req.picks, songs, estimateText, availability.state],
  );
  const message = bookingMessage(req, ctx);

  const check = () => {
    const found = validateBooking(req, plan);
    if (req.date && req.date < today) found.date = 'Escolha uma data a partir de hoje.';
    if (outsideCapital && found.place) found.place = 'Diga a cidade e o bairro.';
    setErrors(found);
    const first = (Object.keys(found) as (keyof BookingRequest)[]).find((k) => found[k]);
    if (first) {
      const field = document.getElementById(id(first));
      (field?.querySelector<HTMLButtonElement>('[data-day][tabindex="0"]') ?? field)?.focus();
    }
    return !first;
  };

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!check()) return;
    window.open(whatsappUrl(message), '_blank', 'noopener');
    setSent(true);
  };

  const copy = async () => {
    if (!check()) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="border border-bronze/20 bg-graphite/95 p-4 backdrop-blur-sm sm:p-7">
      <fieldset>
        <legend className={legendClass}>
          <span className="text-bronze">01</span> Plano
        </legend>
        <div id={id('plan')} tabIndex={-1} className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Plano" aria-describedby={errors.plan ? `${id('plan')}-error` : undefined}>
          {plans.map((p) => (
            <label
              key={p.id}
              className={cn(
                'flex cursor-pointer flex-col gap-2 border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-bronze-hot',
                req.plan === p.id ? 'border-bronze bg-bronze/10' : 'border-bronze/25 hover:border-bronze/60',
              )}
            >
              <input type="radio" name="plan" value={p.id} checked={req.plan === p.id} onChange={() => choosePlan(p)} className="sr-only" />
              <span className="display flex items-center justify-between gap-1 text-3xl lg:max-xl:text-2xl">
                {p.name}
                <span className={cn('grid size-5 shrink-0 place-items-center rounded-full border border-bronze/50', req.plan === p.id && 'bg-bronze text-obsidian')}>
                  {req.plan === p.id && <Check className="size-3.5" aria-hidden="true" />}
                </span>
              </span>
              {p.price !== null && <span className="text-sm text-bronze">a partir de {money(p.price)}</span>}
              <span className="text-sm leading-snug text-stone">{planSummary(p)}</span>
            </label>
          ))}
        </div>
        <Help id={id('plan')} error={errors.plan} />
      </fieldset>

      <fieldset className="mt-8 border-t border-bronze/20 pt-6">
        <legend className={cn(legendClass, 'float-left w-full')}>
          <span className="text-bronze">02</span> <span id={id('date-label')}>Data do evento</span>
        </legend>
        <div className="clear-both">
          {availability.state === 'ready' ? (
            <div id={id('date')} tabIndex={-1}>
              <DatePicker
                labelId={id('date-label')}
                value={req.date}
                today={today}
                busy={availability.busy}
                invalid={!!errors.date}
                describedBy={errors.date ? `${id('date')}-error` : id('date-status')}
                onChange={(iso) => set('date', iso)}
              />
            </div>
          ) : availability.state === 'error' ? (
            <input
              {...text('date')}
              type="date"
              min={today}
              aria-labelledby={id('date-label')}
              aria-describedby={errors.date ? `${id('date')}-error` : id('date-status')}
            />
          ) : null}
        </div>
        <Help id={id('date')} error={errors.date} />
        <p id={id('date-status')} className="mt-2 text-sm text-stone empty:hidden" aria-live="polite">
          {availability.state === 'loading' && 'Conferindo a agenda…'}
          {availability.state === 'error' && 'Agenda indisponível. Informe a data que você prefere e a banda confirma pelo WhatsApp.'}
          {availability.state === 'ready' && req.date && <span className="text-bronze">Data escolhida: {req.date.split('-').reverse().join('/')}</span>}
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm text-stone">
          <input
            type="checkbox"
            name="flexibleDate"
            checked={req.flexibleDate}
            onChange={(e) => set('flexibleDate', e.target.checked)}
            className="size-4 accent-bronze"
          />
          Data flexível
        </label>
        <Field id={id('time')} label="Horário de início" optional className="mt-5 sm:max-w-56">
          <input {...text('time')} type="time" />
        </Field>
      </fieldset>

      <fieldset className="mt-8 border-t border-bronze/20 pt-6">
        <legend className={cn(legendClass, 'float-left w-full')}>
          <span className="text-bronze">03</span> Evento
        </legend>
        <div className="clear-both grid gap-5 sm:grid-cols-2">
          <Field id={id('name')} label="Seu nome" error={errors.name}>
            <input {...text('name')} aria-required="true" autoComplete="name" />
          </Field>
          <Field id={id('whatsapp')} label="Seu WhatsApp" error={errors.whatsapp}>
            <input
              {...text('whatsapp')}
              aria-required="true"
              onChange={(e) => set('whatsapp', maskPhone(e.target.value))}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(41) 99999-9999"
            />
          </Field>
          <Field id={id('eventType')} label="Tipo de evento" error={errors.eventType}>
            <Select
              id={id('eventType')}
              value={req.eventType}
              options={EVENT_TYPES}
              placeholder="Escolha…"
              required
              invalid={!!errors.eventType}
              onChange={(v) => set('eventType', v)}
            />
          </Field>
          <Field id={id('region')} label="Onde vai ser" error={errors.region}>
            <Select id={id('region')} value={req.region} options={regions} placeholder="Escolha…" required invalid={!!errors.region} onChange={(v) => set('region', v)} />
          </Field>
          <Field id={id('place')} label={outsideCapital ? 'Cidade e bairro' : 'Bairro ou endereço'} error={errors.place}>
            <input {...text('place')} aria-required="true" placeholder={outsideCapital ? 'São José dos Pinhais, Centro' : 'Batel, Rua…'} autoComplete="street-address" />
          </Field>
          <Field id={id('venue')} label="Nome do local" optional>
            <input {...text('venue')} placeholder="Bar, salão, empresa…" />
          </Field>
          <Field id={id('area')} label="Tamanho do espaço" optional hint="Ajuda a saber quanto som o lugar precisa.">
            <Select id={id('area')} value={req.area} options={areas} placeholder="Escolha…" onChange={(v) => set('area', v)} />
          </Field>
          <Field id={id('speakers')} label="O local tem caixas de som?" optional>
            <Select
              id={id('speakers')}
              value={req.speakers}
              options={YES_NO}
              placeholder="Escolha…"
              onChange={(v) => {
                set('speakers', v);
                if (v !== 'Sim') set('speakerCount', '');
              }}
            />
          </Field>
          {req.speakers === 'Sim' ? (
            <Field id={id('speakerCount')} label="Quantas caixas?" optional>
              <Select id={id('speakerCount')} value={req.speakerCount} options={SPEAKER_COUNTS} placeholder="Escolha…" onChange={(v) => set('speakerCount', v)} />
            </Field>
          ) : (
            <div className="hidden sm:block" aria-hidden="true" />
          )}
          <Field id={id('duration')} label="Duração do show" optional>
            <Select id={id('duration')} value={req.duration} options={DURATIONS} placeholder="Escolha…" onChange={(v) => set('duration', v)} />
          </Field>
          <Field id={id('source')} label="Como conheceu a banda?" optional>
            <input {...text('source')} placeholder="Instagram, TikTok, indicação…" />
          </Field>
        </div>
      </fieldset>

      {plan && songSection && (
        <fieldset className="mt-8 border-t border-bronze/20 pt-6" data-song-section>
          <legend className={cn(legendClass, 'float-left w-full')}>
            <span className="text-bronze">{step(4)}</span> Músicas
          </legend>
          <div className="clear-both grid gap-6">
            {plan.songPicks > 0 && (
              <div>
                <p id={`${id('picks')}-label`} className="mb-1.5 font-mono text-[0.6875rem] tracking-[0.16em] text-bone uppercase">
                  Escolha até {plan.songPicks} do repertório
                </p>
                <div id={id('picks')} tabIndex={-1}>
                  <SongPicker id={`${id('picks')}-list`} songs={songs} max={plan.songPicks} value={req.picks} invalid={!!errors.picks} onChange={(v) => set('picks', v)} />
                </div>
                <Help
                  id={id('picks')}
                  error={errors.picks}
                  hint={`O resto do show a banda completa. Veja tudo em ${site.url.replace('https://', '')}/repertorio.`}
                />
              </div>
            )}
            {plan.suggestions !== 'none' && (
              <Field
                id={id('suggestions')}
                label={plan.suggestions === 'garantida' ? `Até ${plan.maxSuggestions} fora do repertório, com garantia` : 'Sugestões fora do repertório'}
                optional
                error={errors.suggestions}
                hint={
                  plan.suggestions === 'garantida'
                    ? 'Uma por linha, com o artista. Essas a gente garante que toca.'
                    : `Uma por linha, até ${plan.maxSuggestions}. Sem garantia: a gente avalia e confirma na negociação.`
                }
              >
                <textarea {...text('suggestions')} rows={3} placeholder="Evidências – Chitãozinho & Xororó" />
              </Field>
            )}
          </div>
        </fieldset>
      )}

      <fieldset className="mt-8 border-t border-bronze/20 pt-6" data-audience>
        <legend className={cn(legendClass, 'float-left w-full')}>
          <span className="text-bronze">{step(5)}</span> Seu público
        </legend>
        <p className="clear-both mb-5 border-l-2 border-bronze pl-4 text-bone">
          Opcional, mas faz muita diferença no show. Sabendo quem vai estar lá, a gente monta um setlist que conversa com o seu público
          e acerta o clima da pista do começo ao fim.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id={id('audience')} label="Quantas pessoas" optional>
            <input {...text('audience')} inputMode="numeric" placeholder="Ex.: 80 pessoas" />
          </Field>
          <Field id={id('averageAge')} label="Idade média" optional>
            <Select id={id('averageAge')} value={req.averageAge} options={AGES} placeholder="Escolha…" onChange={(v) => set('averageAge', v)} />
          </Field>
          <Field id={id('crowdGenre')} label="O que o público mais curte" optional>
            <Select id={id('crowdGenre')} value={req.crowdGenre} options={CROWD_GENRES} placeholder="Escolha…" onChange={(v) => set('crowdGenre', v)} />
          </Field>
          <Field id={id('kids')} label="Vai ter crianças?" optional hint="A gente adapta o repertório e o volume.">
            <Select id={id('kids')} value={req.kids} options={YES_NO} placeholder="Escolha…" onChange={(v) => set('kids', v)} />
          </Field>
        </div>
      </fieldset>

      {quote && (
        <section className="mt-8 border border-bronze/40 bg-obsidian/70 p-5" aria-labelledby={id('quote')} data-quote>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id={id('quote')} className="font-mono text-[0.6875rem] font-medium tracking-[0.16em] uppercase">
              Pré-orçamento · simulação
            </h3>
          </div>
          <p className="display mt-3 text-4xl text-bronze sm:text-5xl" aria-live="polite" data-estimate>
            {estimateText}
          </p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {quote.lines.map((l) => (
              <li key={l.label} className="flex justify-between gap-4">
                <span className="text-stone">{l.label}</span>
                <span className="tabular-nums">{l.value}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-bronze/20 pt-3 text-sm text-stone">
            É só uma simulação. O orçamento final sai depois que a gente confirmar todos os detalhes do evento com você.
          </p>
        </section>
      )}

      <div className="mt-7 flex flex-col gap-3">
        <button type="submit" className="btn btn-primary h-14 px-2 text-xs sm:text-sm">
          <WhatsAppGlyph className="size-5" />
          Enviar pelo WhatsApp
        </button>
        <button type="button" onClick={copy} className="btn btn-ghost px-2 text-xs sm:text-sm">
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? 'Copiado' : 'Copiar pedido'}
        </button>
      </div>
      <p className="mt-4 text-sm text-stone" role="status" aria-live="polite">
        {sent
          ? 'Abrimos o WhatsApp com seu pedido. Se não abriu, use “Copiar pedido” e cole na conversa com a banda.'
          : `Você confere a mensagem no WhatsApp antes de enviar. ${site.replyPromise}`}
      </p>
    </form>
  );
}
