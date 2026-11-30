'use server';

/* The contact forms send here. The note reaches Adarsh on Discord, where he already looks, and no
   email address is ever on the page. Two ways, set in .env.local (and the host's environment settings):

   1. A DM from his own bot (preferred). DISCORD_BOT_TOKEN and DISCORD_USER_ID.
      discord.com/developers → New Application → Bot → Reset Token. Invite the bot to a server he's in
      (a bot can only DM people it shares a server with). His user ID: Developer Mode on, right-click
      his name → Copy User ID. The bot never has to be online: this sends one request per note.
   2. A post in a channel through a webhook. DISCORD_WEBHOOK_URL.
      Channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL.

   The token and the webhook URL are passwords: they live only in env settings, never in the code. */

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

/* A few notes per visitor every ten minutes (on the live site). Kept in memory, so it is a speed bump for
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

  const token = process.env.DISCORD_BOT_TOKEN;
  const userId = process.env.DISCORD_USER_ID;
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  const viaBot = Boolean(token && userId);
  if (!viaBot && !webhook) return { ok: false, error: 'The form isn’t connected yet. Please try LinkedIn for now.' };

  const h = await headers();
  const who = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  // the limit is for the live site; on your own machine it would only get in the way of testing
  if (process.env.NODE_ENV === 'production' && tooMany(who)) return { ok: false, error: 'That’s a few notes in a row. Please try again in a little while.' };

  const note = {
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
  };

  try {
    const sent = viaBot ? await dm(token!, userId!, note) : await post(webhook!, { username: 'Portfolio inbox', ...note });
    if (!sent) return { ok: false, error: 'Something went wrong sending that. Please try again.' };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Something went wrong sending that. Please try again.' };
  }
}

const post = async (url: string, body: object, auth?: string) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return res.ok ? res : null;
};

/* the bot opens (or reuses) its DM with Adarsh, then sends the note there */
const dmChannels = new Map<string, string>(); // user ID → DM channel, so the DM is opened once
async function dm(token: string, userId: string, note: object) {
  const api = process.env.DISCORD_API_BASE ?? 'https://discord.com/api/v10'; // the override is only for local tests
  const auth = `Bot ${token}`;
  let channel = dmChannels.get(userId);
  if (!channel) {
    const res = await post(`${api}/users/@me/channels`, { recipient_id: userId }, auth);
    channel = ((await res?.json()) as { id?: string } | undefined)?.id;
    if (!channel) return null;
    dmChannels.set(userId, channel);
  }
  const sent = await post(`${api}/channels/${channel}/messages`, note, auth);
  if (!sent) dmChannels.delete(userId); // open it afresh next time
  return sent;
}
