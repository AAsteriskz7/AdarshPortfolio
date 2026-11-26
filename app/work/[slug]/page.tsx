import { notFound } from 'next/navigation';
import { Blueprint } from '@/components/rooms/Blueprint';

/** Case studies (Blueprint room). Only AutoTrade V4 has a drawing set so far. */
const CASE_STUDIES = ['autotrade-v4'];

export const dynamicParams = false;
export function generateStaticParams() {
  return CASE_STUDIES.map((slug) => ({ slug }));
}

export const metadata = { title: 'AutoTrade V4 case study — Adarsh Setty' };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!CASE_STUDIES.includes(slug)) notFound();
  return <Blueprint />;
}
