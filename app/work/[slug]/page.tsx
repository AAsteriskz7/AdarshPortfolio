import { notFound } from 'next/navigation';
import { Blueprint } from '@/components/rooms/Blueprint';
import { issued, setBySlug } from '@/data/work';
import { meta } from '@/lib/meta';

/* One page per issued drawing set (case study or concept), all from the Blueprint template. */

export const dynamicParams = false;
export function generateStaticParams() {
  return issued.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const set = setBySlug((await params).slug);
  if (!set) return meta('Work — Adarsh Setty', 'Case studies by Adarsh Setty.');
  return meta(`${set.title} ${set.kind.toLowerCase()} — Adarsh Setty`, set.summary);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const set = setBySlug((await params).slug);
  if (!set) notFound();
  return <Blueprint set={set} />;
}
