import { ogCard, ogSize, ogType } from '@/lib/og';

export const size = ogSize;
export const contentType = ogType;
export const alt = 'Adarsh Setty: engineer, product builder and AI safety';

export default function Image() {
  return ogCard({ tone: 'home', kicker: 'Portfolio', title: 'Adarsh Setty', line: 'Engineer, product builder and AI safety. Computer Science at Georgia Tech.' });
}
