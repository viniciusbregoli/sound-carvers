// Booking form (layout re-implemented from 21st.dev meschacirung/contact-form, fields rewritten for bookers).
// Visitors pick a plan and a free date, see a budget simulation and send the request. The request goes to the
// setlist app (POST /api/public/booking), which emails the band. WhatsApp, copy and email stay as fallbacks.
import { useEffect, useId, useMemo, useState, type ChangeEvent, type SubmitEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Copy, Mail, Send } from 'lucide-react';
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
  bookingPayload,
  emptyBooking,
  maskPhone,
  validateBooking,
  type BookingErrors,
  type BookingRequest,
} from '@/lib/booking';
import { estimate, money, suggestionList, type Plan, type Pricing } from '@/lib/quote';
import { mailtoUrl, site, whatsappUrl } from '@/site';
import { cn } from '@/lib/utils';

/** Where the setlist app answers /api/public/*. Empty = same origin (Caddy proxies it). */
const API = (import.meta.env.PUBLIC_BOOKING_API ?? '').replace(/\/$/, '');

const inputClass =
  'block w-full border border-bronze/25 bg-obsidian/80 px-3.5 py-3 text-base text-bone placeholder:text-stone/60 transition-colors focus:border-bronze-hot focus:outline-none aria-[invalid=true]:border-red-400';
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

function Select(props: { id: string; value: string; options: readonly string[]; placeholder: string; invalid?: boolean; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <select
        id={props.id}
        name={props.id}
        value={props.value}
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
  const picks = p.songPicks ? `Você escolhe ${p.songPicks} músicas do repertório` : 'A banda monta o setlist';
  if (p.suggestions === 'garantida') return `${picks} e até ${p.maxSuggestions} fora dele, com garantia`;
  if (p.suggestions === 'consulta') return `${picks} e sugere outras, sem garantia`;
  return picks;
}

type Availability = { state: 'loading' } | { state: 'ready'; busy: Set<string> } | { state: 'error' };
type Delivery = { state: 'idle' } | { state: 'sending' } | { state: 'sent' } | { state: 'failed'; error: string };

export default function BookingForm(props: { plans: Plan[]; pricing: Pricing; songs: PickableSong[] }) {
  const { plans, pricing, songs } = props;
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const [req, setReq] = useState<BookingRequest>({ ...emptyBooking, plan: plans[0]?.id ?? '' });
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<BookingErrors>({});
  const [delivery, setDelivery] = useState<Delivery>({ state: 'idle' });
  const [copied, setCopied] = useState(false);
  const [availability, setAvailability] = useState<Availability>({ state: 'loading' });

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const plan = plans.find((p) => p.id === req.plan);
  const busy = availability.state === 'ready' ? availability.busy : new Set<string>();

  useEffect(() => {
    let live = true;
    fetch(`${API}/api/public/availability`, { signal: AbortSignal.timeout(8000) })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { busy: string[] }) => live && setAvailability({ state: 'ready', busy: new Set(data.busy) }))
      .catch(() => live && setAvailability({ state: 'error' }));
    return () => {
      live = false;
    };
  }, []);

  const set = <K extends keyof BookingRequest>(key: K, value: BookingRequest[K]) => {
    setReq((r) => ({ ...r, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (delivery.state === 'failed') setDelivery({ state: 'idle' });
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
  const quote = plan
    ? estimate(plan, pricing, {
        duration: req.duration,
        speakers: req.speakers,
        speakerCount: req.speakerCount,
        area: req.area,
        region: req.region,
        suggestions: suggestions.length,
      })
    : undefined;
  const areas = [...Object.keys(pricing.areas), 'Não sei'];
  const regions = Object.keys(pricing.regions);
  const songSection = !!plan && (plan.songPicks > 0 || plan.suggestions !== 'none');
  const step = (n: number) => String(n + (songSection || n < 4 ? 0 : -1)).padStart(2, '0');
  const estimateText = quote ? (quote.min === quote.max ? money(quote.min) : `${money(quote.min)} a ${money(quote.max)}`) : '';
  const ctx = useMemo(
    () => ({
      plan,
      pickTitles: req.picks.map((pick) => songs.find((s) => s.id === pick)).filter((s) => !!s).map((s) => `${s.title} – ${s.artist}`),
      estimate: estimateText,
    }),
    [plan, req.picks, songs, estimateText],
  );
  const message = bookingMessage(req, ctx);

  const check = () => {
    const found = validateBooking(req, plan);
    if (req.date && !req.flexibleDate && busy.has(req.date)) found.date = 'Essa data já está ocupada. Escolha outra ou marque “data flexível”.';
    setErrors(found);
    const first = (Object.keys(found) as (keyof BookingRequest)[]).find((k) => found[k]);
    if (first) document.getElementById(id(first))?.focus();
    return !first;
  };

  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (delivery.state === 'sending' || !check()) return;
    setDelivery({ state: 'sending' });
    try {
      const res = await fetch(`${API}/api/public/booking`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(bookingPayload(req, ctx, website)),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Não conseguimos enviar agora.');
      setDelivery({ state: 'sent' });
    } catch (err) {
      const reason = err instanceof Error && err.name !== 'TimeoutError' && err.name !== 'TypeError' ? err.message : 'Não conseguimos enviar agora.';
      setDelivery({ state: 'failed', error: `${reason} Mande pelo WhatsApp: o pedido já vai escrito.` });
    }
  };

  const sendWhatsapp = () => {
    if (check()) window.open(whatsappUrl(message), '_blank', 'noopener');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  if (delivery.state === 'sent') {
    return (
      <div className="border border-bronze/40 bg-graphite/95 p-6 sm:p-8" role="status" data-booking-sent>
        <p className="display text-4xl text-bronze">Pedido enviado</p>
        <p className="mt-4 text-lg">Recebemos seu pedido de show. {site.replyPromise}</p>
        <p className="mt-2 text-stone">O valor que você viu é uma simulação. O orçamento final sai depois que a gente confirmar os detalhes com você.</p>
        <button
          type="button"
          className="btn btn-ghost mt-6"
          onClick={() => {
            setReq({ ...emptyBooking, plan: plans[0]?.id ?? '' });
            setDelivery({ state: 'idle' });
          }}
        >
          Fazer outro pedido
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="border border-bronze/20 bg-graphite/95 p-4 backdrop-blur-sm sm:p-7">
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div className="sr-only" aria-hidden="true">
        <label>
          Site
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      <fieldset>
        <legend className={legendClass}>
          <span className="text-bronze">01</span> Plano
        </legend>
        <div id={id('plan')} tabIndex={-1} className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Plano" aria-describedby={errors.plan ? `${id('plan')}-error` : undefined}>
          {plans.map((p) => (
            <label
              key={p.id}
              className={cn(
                'flex cursor-pointer flex-col gap-1 border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-bronze-hot',
                req.plan === p.id ? 'border-bronze bg-bronze/10' : 'border-bronze/25 hover:border-bronze/60',
              )}
            >
              <input type="radio" name="plan" value={p.id} checked={req.plan === p.id} onChange={() => choosePlan(p)} className="sr-only" />
              <span className="flex items-center justify-between gap-2 font-semibold">
                {p.name}
                {req.plan === p.id && <Check className="size-4 text-bronze" aria-hidden="true" />}
              </span>
              <span className="text-sm text-bronze">a partir de {money(p.price)}</span>
              <span className="text-xs leading-relaxed text-stone">{planSummary(p)}</span>
            </label>
          ))}
        </div>
        <Help id={id('plan')} error={errors.plan} />
      </fieldset>

      <fieldset className="mt-8 border-t border-bronze/20 pt-6">
        <legend className={cn(legendClass, 'float-left w-full')}>
          <span className="text-bronze">02</span> <span id={id('date-label')}>Data do evento</span>
        </legend>
        <div id={id('date')} tabIndex={-1} className="clear-both">
          <DatePicker
            labelId={id('date-label')}
            value={req.date}
            today={today}
            busy={busy}
            invalid={!!errors.date}
            describedBy={`${id('date')}-status`}
            onChange={(iso) => set('date', iso)}
          />
        </div>
        <Help id={id('date')} error={errors.date} />
        <p id={`${id('date')}-status`} className="mt-2 text-xs text-stone" aria-live="polite">
          {availability.state === 'loading' && 'Conferindo a agenda…'}
          {availability.state === 'ready' && 'Datas riscadas já estão ocupadas.'}
          {availability.state === 'error' && 'Não conseguimos conferir a agenda agora. A gente confirma a data na resposta.'}
          {req.date && ` Escolhida: ${req.date.split('-').reverse().join('/')}.`}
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
            <input {...text('name')} autoComplete="name" />
          </Field>
          <Field id={id('whatsapp')} label="Seu WhatsApp" error={errors.whatsapp}>
            <input
              {...text('whatsapp')}
              onChange={(e) => set('whatsapp', maskPhone(e.target.value))}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(41) 99999-9999"
            />
          </Field>
          <Field id={id('email')} label="Seu email" optional error={errors.email}>
            <input {...text('email')} type="email" autoComplete="email" placeholder="voce@exemplo.com" />
          </Field>
          <Field id={id('eventType')} label="Tipo de evento" error={errors.eventType}>
            <Select
              id={id('eventType')}
              value={req.eventType}
              options={EVENT_TYPES}
              placeholder="Escolha…"
              invalid={!!errors.eventType}
              onChange={(v) => set('eventType', v)}
            />
          </Field>
          <Field id={id('region')} label="Onde vai ser" error={errors.region}>
            <Select id={id('region')} value={req.region} options={regions} placeholder="Escolha…" invalid={!!errors.region} onChange={(v) => set('region', v)} />
          </Field>
          <Field id={id('place')} label="Bairro ou endereço" error={errors.place}>
            <input {...text('place')} placeholder="Batel, Rua…" autoComplete="street-address" />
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
            {pricing.placeholder && <span className="placeholder-badge">Valores de exemplo</span>}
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
        <button type="submit" className="btn btn-primary h-14 px-2 text-xs sm:text-sm" disabled={delivery.state === 'sending'}>
          <Send className="size-5" aria-hidden="true" />
          {delivery.state === 'sending' ? 'Enviando…' : 'Enviar pedido'}
        </button>
        <div className="grid grid-cols-1 gap-2 min-[25rem]:grid-cols-3">
          <button type="button" onClick={sendWhatsapp} className={cn('btn px-2 text-xs sm:text-sm', delivery.state === 'failed' ? 'btn-primary' : 'btn-ghost')}>
            <WhatsAppGlyph className="size-4" />
            WhatsApp
          </button>
          <button type="button" onClick={copy} className="btn btn-ghost px-2 text-xs sm:text-sm">
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
          <a href={mailtoUrl('Orçamento de show', message)} className="btn btn-ghost px-2 text-xs sm:text-sm">
            <Mail className="size-4" aria-hidden="true" />
            Email
          </a>
        </div>
      </div>
      <p className={cn('mt-4 text-sm', delivery.state === 'failed' ? 'text-red-300' : 'text-stone')} role="status" aria-live="polite" data-delivery>
        {delivery.state === 'failed' ? delivery.error : `O pedido chega no email da banda. ${site.replyPromise}`}
      </p>
    </form>
  );
}
