/* The newest post from each of Adarsh's four writing platforms, read from their public RSS feeds
   on the server. Cached and refreshed every 6 hours, so the Writing page stays current on its own.
   If a feed can't be read, that platform still shows, linking to its profile. */

export const PLATFORMS = [
  { id: 'substack', name: 'Substack', profile: 'https://substack.com/@aasteriskz', feed: 'https://aasteriskz.substack.com/feed' },
  { id: 'medium', name: 'Medium', profile: 'https://medium.com/@aasteriskz', feed: 'https://medium.com/feed/@aasteriskz' },
  { id: 'hashnode', name: 'Hashnode', profile: 'https://aasteriskz.hashnode.dev/', feed: 'https://aasteriskz.hashnode.dev/rss.xml' },
  { id: 'devto', name: 'dev.to', profile: 'https://dev.to/aasteriskz', feed: 'https://dev.to/feed/aasteriskz' },
] as const;

export interface Latest {
  platform: string;
  /** the newest post's title, or undefined if the feed couldn't be read */
  title?: string;
  /** the post, or the platform's profile as a fallback */
  url: string;
  /** ISO date of the post */
  date?: string;
}

const REFRESH = 60 * 60 * 6;

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, '’')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
const tag = (item: string, name: string) => decode(item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '');

async function newest(p: (typeof PLATFORMS)[number]): Promise<Latest> {
  const fallback = { platform: p.name, url: p.profile };
  try {
    const res = await fetch(p.feed, { next: { revalidate: REFRESH }, headers: { 'User-Agent': 'portfolio-writing-page' } });
    if (!res.ok) return fallback;
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
      const d = new Date(tag(it, 'pubDate'));
      return { title: tag(it, 'title'), url: tag(it, 'link'), date: Number.isNaN(d.getTime()) ? '' : d.toISOString() };
    });
    const top = items.filter((i) => i.title && i.url.startsWith('https://')).sort((a, b) => b.date.localeCompare(a.date))[0];
    return top ? { platform: p.name, ...top } : fallback;
  } catch {
    return fallback;
  }
}

/** one entry per platform, in the order above */
export const latestPerPlatform = () => Promise.all(PLATFORMS.map(newest));
