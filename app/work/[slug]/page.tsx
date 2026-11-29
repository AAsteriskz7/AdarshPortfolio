import { notFound } from 'next/navigation';
import { Blueprint } from '@/components/rooms/Blueprint';
import { issued, setBySlug } from '@/data/work';

/* One page per issued drawing set (case study or concept), all from the Blueprint template. */

export const dynamicParams = false;
export function generateStaticParams() {
  return issued.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const set = setBySlug((await params).slug);
  return { title: set ? `${set.title} ${set.kind.toLowerCase()} — Adarsh Setty` : 'Work — Adarsh Setty' };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const set = setBySlug((await params).slug);
  if (!set) notFound();
  return <Blueprint set={set} />;
}
