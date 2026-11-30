'use server';

/* The contact forms send here. The note is posted to a Discord channel through a webhook, so it
   reaches Adarsh where he already looks, and no email address is ever on the page.

   Setup: Discord → channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL,
   then put it in .env.local (and the host's environment settings) as DISCORD_WEBHOOK_URL.
   Treat that URL like a password: anyone who has it can post into the channel. */

import { headers } from 'next/headers';

export interface Note {
  name: string;
  email: string;
  message: string;
  company?: string;
  /** a hidden field people never see; bots that fill in every field fill this one too */
  website?: string;
}
export type SendResult = { ok: true } | { ok: false; error: string };

const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '');

/* A few notes per visitor every ten minutes. Kept in memory, so it is a speed bump for
   spam rather than a hard guarantee (each server instance keeps its own count). */
const WINDOW = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;
const recent = new Map<string, number[]>();
function tooMany(who: string) {
  const now = Date.now();
  const times = (recent.get(who) ?? []).filter((t) => now - t < WINDOW);
  if (times.length >= MAX_PER_WINDOW) return true;
  recent.set(who, [...times, now]);
  if (recent.size > 5000) recent.clear(); // never let the map grow without bound
  return false;
}

export async function sendNote(input: Note): Promise<SendResult> {
  // a bot filled the hidden field: pretend it worked and drop it
  if (clip(input?.website, 200)) return { ok: true };

  const name = clip(input?.name, 100);
  const email = clip(input?.email, 200);
  const company = clip(input?.company, 120);
  const message = clip(input?.message, 2000);
  if (!name || !message) return { ok: false, error: 'Add your name and a message.' };
  if (!okEmail(email)) return { ok: false, error: 'That email doesn’t look right.' };

  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook) return { ok: false, error: 'The form isn’t connected yet. Please try LinkedIn for now.' };

  const h = await headers();
  const who = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  if (tooMany(who)) return { ok: false, error: 'That’s a few notes in a row. Please try again in a little while.' };

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Portfolio inbox',
        // nobody can ping @everyone, @here, a role or a person through the form
        allowed_mentions: { parse: [] },
        embeds: [
          {
            title: `New note from ${name}`,
            description: message,
            color: 0x6a4dd6,
            fields: [
              { name: 'Email', value: email, inline: true },
              ...(company ? [{ name: 'Company or school', value: company, inline: true }] : []),
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, error: 'Something went wrong sending that. Please try again.' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Something went wrong sending that. Please try again.' };
  }
}
