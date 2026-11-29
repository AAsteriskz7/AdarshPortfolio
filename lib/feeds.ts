/* Posts from Adarsh's four writing platforms, read from their public RSS feeds on the server.
   Cached and refreshed every 6 hours, so the Writing page stays current on its own.
   If a feed can't be read, that platform just has no posts (the page links to its profile). */

export const PLATFORMS = [
  { id: 'substack', name: 'Substack', profile: 'https://substack.com/@aasteriskz', feed: 'https://aasteriskz.substack.com/feed' },
  { id: 'medium', name: 'Medium', profile: 'https://medium.com/@aasteriskz', feed: 'https://medium.com/feed/@aasteriskz' },
  { id: 'hashnode', name: 'Hashnode', profile: 'https://aasteriskz.hashnode.dev/', feed: 'https://aasteriskz.hashnode.dev/rss.xml' },
  { id: 'devto', name: 'dev.to', profile: 'https://dev.to/aasteriskz', feed: 'https://dev.to/feed/aasteriskz' },
] as const;
export type PlatformId = (typeof PLATFORMS)[number]['id'];

export interface Post {
  platformId: PlatformId;
  platform: string;
  title: string;
  url: string;
  /** ISO date */
  date: string;
  /** the opening of the post, as plain text */
  excerpt: string;
}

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
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
const tag = (item: string, name: string) => decode(item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '');
/** first ~150 characters of the post as plain text, cut at a word */
const opening = (html: string) => {
  const t = decode(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().replace(/^TL;DR Summary:\s*/i, '');
  return t.length > 150 ? `${t.slice(0, 150).replace(/\s+\S*$/, '')}…` : t;
};

async function read(p: (typeof PLATFORMS)[number]): Promise<Post[]> {
  try {
    const res = await fetch(p.feed, { next: { revalidate: REFRESH }, headers: { 'User-Agent': 'portfolio-writing-page' } });
    if (!res.ok) return [];
    const xml = await res.text();
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
      .map(([, it]) => {
        const d = new Date(tag(it, 'pubDate'));
        return {
          platformId: p.id,
          platform: p.name,
          title: tag(it, 'title'),
          url: tag(it, 'link'),
          date: Number.isNaN(d.getTime()) ? '' : d.toISOString(),
          excerpt: opening(tag(it, 'description') || tag(it, 'content:encoded')),
        };
      })
      .filter((x) => x.title && x.url.startsWith('https://'))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch {
    return [];
  }
}

/** every post from every platform, newest first */
export const allPosts = async () => (await Promise.all(PLATFORMS.map(read))).flat().sort((a, b) => b.date.localeCompare(a.date));

/** one entry per platform (its newest post, or its profile), in the order above */
export const latestFrom = (posts: Post[]): Latest[] =>
  PLATFORMS.map((p) => {
    const top = posts.find((x) => x.platformId === p.id);
    return top ? { platform: p.name, title: top.title, url: top.url, date: top.date } : { platform: p.name, url: p.profile };
  });
