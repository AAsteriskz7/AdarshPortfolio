import { Press } from '@/components/rooms/Press';
import { allPosts, latestFrom } from '@/lib/feeds';

export const metadata = { title: 'Writing — Adarsh Setty' };
// re-read the platforms' feeds every 6 hours
export const revalidate = 21600;

export default async function Page() {
  const posts = await allPosts();
  return <Press latest={latestFrom(posts)} posts={posts} />;
}
