import { Press } from '@/components/rooms/Press';
import { allPosts, latestFrom } from '@/lib/feeds';
import { meta } from '@/lib/meta';

export const metadata = meta('Writing — Adarsh Setty', 'Essays and engineering notes by Adarsh Setty on engineering, product and AI safety, across Substack, Medium, Hashnode and dev.to.');
// re-read the platforms' feeds every 6 hours
export const revalidate = 21600;

export default async function Page() {
  const posts = await allPosts();
  return <Press latest={latestFrom(posts)} posts={posts} />;
}
