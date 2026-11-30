import { ogCard, ogSize, ogType } from '@/lib/og';

export const size = ogSize;
export const contentType = ogType;
export const alt = 'Work by Adarsh Setty';

export default function Image() {
  return ogCard({ tone: 'work', kicker: 'Work', title: 'Work', line: 'Case studies and the full register of projects: trading systems, AI products and AI safety.' });
}
