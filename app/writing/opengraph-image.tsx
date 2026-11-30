import { ogCard, ogSize, ogType } from '@/lib/og';

export const size = ogSize;
export const contentType = ogType;
export const alt = 'Writing by Adarsh Setty';

export default function Image() {
  return ogCard({ tone: 'writing', kicker: 'Writing', title: 'Writing', line: 'Engineering, product and AI safety, across Substack, Medium, Hashnode and dev.to.' });
}
