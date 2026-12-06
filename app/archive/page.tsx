import { ArchiveCrate } from '@/components/rooms/ArchiveCrate';

import { meta } from '@/lib/meta';

export const metadata = meta('Archive — Adarsh Setty', 'Every role, project, award and certificate of Adarsh Setty’s, one record per year.');

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <ArchiveCrate initialQuery={q ?? ''} />;
}
