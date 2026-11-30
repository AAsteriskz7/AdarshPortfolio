import type { Metadata } from 'next';

/* A page's title and description, set once and used for the browser tab, search results and
   link previews (Open Graph and X). The preview image comes from the room's opengraph-image file. */
export function meta(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: { title, description, siteName: 'Adarsh Setty', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}
