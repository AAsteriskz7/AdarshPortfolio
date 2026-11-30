import { ogCard, ogSize, ogType } from '@/lib/og';
import { issued, setBySlug } from '@/data/work';

export const size = ogSize;
export const contentType = ogType;
export const alt = 'A case study by Adarsh Setty';

export function generateStaticParams() {
  return issued.map((d) => ({ slug: d.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const set = setBySlug((await params).slug);
  return ogCard({
    tone: 'work',
    kicker: set ? `${set.no} · ${set.kind}` : 'Work',
    title: set?.title ?? 'Work',
    line: set?.sheet?.dimension ?? set?.summary ?? 'A case study by Adarsh Setty.',
  });
}
