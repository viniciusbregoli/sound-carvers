// Booking form (layout re-implemented from 21st.dev meschacirung/contact-form, fields rewritten for bookers).
// There is no backend: submitting opens WhatsApp with the request already written,
// with "copy" and email as fallbacks.
import { useId, useRef, useState, type ChangeEvent, type SubmitEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Copy, Mail } from 'lucide-react';
import { siWhatsapp } from 'simple-icons';
import {
  DURATIONS,
  EVENT_TYPES,
  FORMATS,
  SOUND,
  bookingMessage,
  emptyBooking,
  maskPhone,
  validateBooking,
  type BookingErrors,
  type BookingRequest,
} from '@/lib/booking';
import { mailtoUrl, whatsappUrl } from '@/site';
import { cn } from '@/lib/utils';

const inputClass =
  'block w-full border border-bronze/25 bg-obsidian/80 px-3.5 py-3 text-base text-bone placeholder:text-stone/60 transition-colors focus:border-bronze-hot focus:outline-none aria-[invalid=true]:border-red-400';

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
      {props.hint && !props.error && (
        <p id={`${props.id}-hint`} className="mt-1.5 text-xs text-stone">
          {props.hint}
        </p>
      )}
      {props.error && (
        <p id={`${props.id}-error`} className="mt-1.5 text-sm text-red-300">
          {props.error}
        </p>
      )}
    </div>
  );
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

export default function BookingForm() {
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const [req, setReq] = useState<BookingRequest>(emptyBooking);
  const [errors, setErrors] = useState<BookingErrors>({});
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof BookingRequest>(key: K, value: BookingRequest[K]) => {
    setReq((r) => ({ ...r, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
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

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const message = bookingMessage(req);

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = validateBooking(req);
    setErrors(found);
    const first = Object.keys(found)[0] as keyof BookingRequest | undefined;
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    window.open(whatsappUrl(message), '_blank', 'noopener');
    setSent(true);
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

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="border border-bronze/20 bg-graphite/95 p-6 backdrop-blur-sm sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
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
        <Field id={id('date')} label="Data do evento" error={errors.date}>
          <input {...text('date')} type="date" min={today} />
          <label className="mt-2 flex items-center gap-2 text-sm text-stone">
            <input
              type="checkbox"
              name="flexibleDate"
              checked={req.flexibleDate}
              onChange={(e) => set('flexibleDate', e.target.checked)}
              className="size-4 accent-bronze"
            />
            Data flexível
          </label>
        </Field>
        <Field id={id('place')} label="Cidade e bairro" error={errors.place}>
          <input {...text('place')} placeholder="Curitiba, Batel" autoComplete="address-level2" />
        </Field>
        <Field id={id('venue')} label="Nome do local" optional>
          <input {...text('venue')} placeholder="Bar, salão, empresa…" />
        </Field>
      </div>

      <details className="group mt-6 border-t border-bronze/20 pt-5 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between font-mono text-[0.6875rem] font-medium tracking-[0.16em] uppercase">
          Mais detalhes (ajudam no orçamento)
          <ChevronDown className="size-4 text-bronze transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field id={id('time')} label="Horário de início" optional>
            <input {...text('time')} type="time" />
          </Field>
          <Field id={id('duration')} label="Duração do show" optional>
            <Select id={id('duration')} value={req.duration} options={DURATIONS} placeholder="Escolha…" onChange={(v) => set('duration', v)} />
          </Field>
          <Field id={id('audience')} label="Público estimado" optional>
            <input {...text('audience')} inputMode="numeric" placeholder="Ex.: 80 pessoas" />
          </Field>
          <Field id={id('format')} label="Formato" optional>
            <Select id={id('format')} value={req.format} options={FORMATS} placeholder="Escolha…" onChange={(v) => set('format', v)} />
          </Field>
          <Field id={id('sound')} label="O local tem som?" optional>
            <Select id={id('sound')} value={req.sound} options={SOUND} placeholder="Escolha…" onChange={(v) => set('sound', v)} />
          </Field>
          <Field id={id('source')} label="Como conheceu a banda?" optional>
            <input {...text('source')} placeholder="Instagram, indicação…" />
          </Field>
          <Field id={id('songs')} label="Músicas que não podem faltar" optional className="sm:col-span-2">
            <textarea {...text('songs')} rows={3} />
          </Field>
        </div>
      </details>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" className="btn btn-primary h-14 px-6 text-base">
          <WhatsAppGlyph className="size-5" />
          Enviar pelo WhatsApp
        </button>
        <div className="flex gap-2">
          <button type="button" onClick={copy} className="btn btn-ghost flex-1 sm:flex-none">
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? 'Copiado' : 'Copiar pedido'}
          </button>
          <a href={mailtoUrl('Orçamento de show', message)} className="btn btn-ghost flex-1 sm:flex-none">
            <Mail className="size-4" aria-hidden="true" />
            Email
          </a>
        </div>
      </div>
      <p className="mt-4 text-sm text-stone" role="status" aria-live="polite">
        {sent
          ? 'Abrimos o WhatsApp com seu pedido. Se não abriu, use “Copiar pedido” ou mande por email.'
          : 'O WhatsApp abre com o pedido já escrito; é só enviar. Respondemos em até 24 horas.'}
      </p>
    </form>
  );
}
