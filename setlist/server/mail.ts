import { readFileSync } from 'node:fs';

export type Mail = { subject: string; text: string; replyTo?: string };
/** Sends one email to the band; rejects when the provider refuses it. */
export type Mailer = (mail: Mail) => Promise<void>;

/**
 * Sends through the Resend HTTP API. The key is read from `keyFile` on every send,
 * so rotating it needs no restart (same pattern as the MCP token).
 */
export function createResendMailer(opts: { keyFile: string; from: string; to: string }): Mailer {
  return async (mail) => {
    const key = readFileSync(opts.keyFile, 'utf8').trim();
    if (!key) throw new Error('Resend API key file is empty');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: opts.from,
        to: [opts.to],
        subject: mail.subject,
        text: mail.text,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  };
}
