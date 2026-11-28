'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  DEFAULT_CONFIG,
  readStoredConfig,
  readUrlConfig,
  recommendMode,
  storeConfig,
  type ExperienceConfig,
  type Mode,
} from '@/lib/experience';
import * as sonar from '@/lib/soundlab';
import { Gate } from './Gate';
import { TopBar } from './TopBar';
import { SmoothScroll } from './SmoothScroll';

type Phase = 'config' | 'loading' | 'done';

interface ExperienceContextValue {
  config: ExperienceConfig;
  /** false until settings are read from URL/storage (client only). */
  resolved: boolean;
  phase: Phase;
  setMode: (m: Mode) => void;
  setSound: (on: boolean) => void;
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

export function useExperience() {
  const ctx = useContext(ExperienceContext);
  if (!ctx) throw new Error('useExperience must be used inside <ExperienceProvider>');
  return ctx;
}

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === '/';

  const [config, setConfig] = useState<ExperienceConfig>(DEFAULT_CONFIG);
  const [resolved, setResolved] = useState(false);
  const [phase, setPhase] = useState<Phase>('config');
  const [recommended, setRecommended] = useState<{ mode: Mode; reason: string | null }>({ mode: 'advanced', reason: null });
  const [revealed, setRevealed] = useState(false);

  // Resolve settings once: URL > last visit > device recommendation.
  useEffect(() => {
    const rec = recommendMode();
    const stored = readStoredConfig();
    const fromUrl = readUrlConfig(window.location.search);
    const next: ExperienceConfig = { mode: stored?.mode ?? rec.mode, sound: stored?.sound ?? true, ...fromUrl };
    setRecommended(rec);
    setConfig(next);
    setResolved(true);
    // The setup screen only greets visitors on the home page, and links with ?mode skip it.
    if (fromUrl || window.location.pathname !== '/') setPhase('done');
  }, []);

  useEffect(() => {
    document.documentElement.dataset.mode = config.mode;
  }, [config.mode]);

  const gateUp = isHome && phase !== 'done';
  const visible = !gateUp || revealed;

  useEffect(() => {
    document.documentElement.style.overflow = gateUp ? 'hidden' : '';
  }, [gateUp]);

  // Sonar sound: advanced mode + sound on + gate passed. Audio needs a gesture, so retry on the first press or key.
  const wantSound = resolved && phase === 'done' && config.mode === 'advanced' && config.sound;
  useEffect(() => {
    if (!wantSound) {
      sonar.shutdown();
      return;
    }
    const kick = () => void sonar.ready().catch(() => {});
    kick();
    window.addEventListener('pointerdown', kick, { once: true });
    window.addEventListener('keydown', kick, { once: true });
    return () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
  }, [wantSound]);

  const update = useCallback((patch: Partial<ExperienceConfig>) => {
    setConfig((c) => {
      const next = { ...c, ...patch };
      storeConfig(next);
      return next;
    });
  }, []);

  const choose = useCallback(
    (mode: Mode) => {
      update({ mode });
      if (mode === 'advanced' && config.sound) void sonar.ready().catch(() => {}); // this click is the gesture that unlocks audio
      setPhase('loading');
    },
    [update, config.sound],
  );

  const ctx: ExperienceContextValue = {
    config,
    resolved,
    phase,
    setMode: (mode) => update({ mode }),
    setSound: (sound) => update({ sound }),
  };

  return (
    <ExperienceContext.Provider value={ctx}>
      <SmoothScroll enabled={!(isHome && config.mode === 'advanced')} />
      <div data-site inert={!visible} aria-hidden={!visible} style={visible ? undefined : { visibility: 'hidden' }}>
        {children}
      </div>
      <noscript>
        <style>{'[role=dialog]{display:none!important}[data-site]{visibility:visible!important}'}</style>
      </noscript>
      {resolved && !gateUp && <TopBar />}
      {gateUp && (
        <Gate
          phase={phase === 'loading' ? 'loading' : 'config'}
          mode={config.mode}
          recommended={recommended}
          onChoose={choose}
          onReveal={() => setRevealed(true)}
          onDone={() => setPhase('done')}
        />
      )}
    </ExperienceContext.Provider>
  );
}
