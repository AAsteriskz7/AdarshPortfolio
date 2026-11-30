import { allPosts, latestFrom } from '@/lib/feeds';

/* The newest post from each writing platform, for the site terminal's `posts` command.
   Same feeds and the same 6-hour refresh as the Writing page. */
export const revalidate = 21600;

export async function GET() {
  return Response.json(latestFrom(await allPosts()));
}
