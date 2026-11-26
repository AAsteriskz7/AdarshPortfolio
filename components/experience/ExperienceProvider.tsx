'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_CONFIG,
  detectDevice,
  readStoredConfig,
  readUrlConfig,
  storeConfig,
  type ExperienceConfig,
} from '@/lib/experience';
import { Gate } from './Gate';

type Phase = 'config' | 'loading' | 'done';

interface ExperienceContextValue {
  config: ExperienceConfig;
  setConfig: (c: ExperienceConfig) => void;
  phase: Phase;
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

export function useExperience() {
  const ctx = useContext(ExperienceContext);
  if (!ctx) throw new Error('useExperience must be used inside <ExperienceProvider>');
  return ctx;
}

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<ExperienceConfig>(DEFAULT_CONFIG);
  const [phase, setPhase] = useState<Phase>('config');
  const [hint, setHint] = useState<string | null>(null);

  // Resolve initial settings: URL > last visit > device heuristics > defaults.
  useEffect(() => {
    const fromUrl = readUrlConfig(window.location.search);
    const stored = readStoredConfig();
    const next: ExperienceConfig = { ...DEFAULT_CONFIG, ...stored };

    if (!stored?.motion) {
      const { reducedMotion, lowPower } = detectDevice();
      if (reducedMotion) {
        next.motion = 'minimal';
        setHint('Your system prefers reduced motion, so Minimal is preselected.');
      } else if (lowPower) {
        next.motion = 'minimal';
        setHint('Lighter device detected, so Minimal is preselected.');
      }
    }

    if (fromUrl) {
      setConfig({ ...next, ...fromUrl });
      setPhase('loading');
    } else {
      setConfig(next);
    }
  }, []);

  // Expose settings to CSS anywhere on the site.
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.world = config.world;
    el.dataset.motion = config.motion;
  }, [config]);

  // Lock page scroll while the gate is up.
  useEffect(() => {
    document.documentElement.style.overflow = phase === 'done' ? '' : 'hidden';
  }, [phase]);

  const enter = useCallback(() => {
    storeConfig(config);
    setPhase('loading');
  }, [config]);

  const done = useCallback(() => setPhase('done'), []);
  // The site stays hidden (not painted, not focusable) until the gate starts its exit.
  const [revealed, setRevealed] = useState(false);
  const reveal = useCallback(() => setRevealed(true), []);

  return (
    <ExperienceContext.Provider value={{ config, setConfig, phase }}>
      <div
        data-site
        inert={!revealed}
        aria-hidden={!revealed}
        style={revealed ? undefined : { visibility: 'hidden' }}
      >
        {children}
      </div>
      {/* Without JavaScript the gate can't work, so skip it and show the site. */}
      <noscript>
        <style>{'[role=dialog]{display:none!important}[data-site]{visibility:visible!important}'}</style>
      </noscript>
      {phase !== 'done' && (
        <Gate
          config={config}
          phase={phase}
          hint={hint}
          onChange={setConfig}
          onEnter={enter}
          onReveal={reveal}
          onDone={done}
        />
      )}
    </ExperienceContext.Provider>
  );
}
