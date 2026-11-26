'use client';

import { useExperience } from '@/components/experience/ExperienceProvider';
import { Monograph } from './Monograph';
import { Overdrive } from './Overdrive';

/** Home is one room in two modes: Simple → Monograph, Advanced → Overdrive. */
export function Home() {
  const { config, resolved } = useExperience();
  if (!resolved) return null;
  return config.mode === 'advanced' ? <Overdrive key="advanced" /> : <Monograph key="simple" />;
}
