import { Resume } from '@/components/rooms/Resume';
import { meta } from '@/lib/meta';

export const metadata = meta('Resume — Adarsh Setty', 'Adarsh Setty’s resume, tailored live for engineering, AI safety or product roles, with a PDF of each.');

export default function Page() {
  return <Resume />;
}
