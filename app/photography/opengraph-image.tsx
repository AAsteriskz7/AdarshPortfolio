import { ogCard, ogSize, ogType, photo } from '@/lib/og';

export const size = ogSize;
export const contentType = ogType;
export const alt = 'Photography by Adarsh Setty';

export default async function Image() {
  return ogCard({
    tone: 'photography',
    kicker: 'Photography',
    title: 'Darkroom',
    line: 'Photographs from the Smokies, the Pacific coast and Atlanta.',
    image: await photo('photos/thumb/smokies-panorama.jpg'),
  });
}
