'use client';

/* The hero's "Scroll to enter" cue: a bold bouncing arrow whose colour steps blue → purple →
   green on each landing (.cue-cycle in globals.css). Hover it and a ring of "SCROLL TO ENTER"
   fades in around it, spinning, in the same synced colour. Touch screens just get the arrow. */

const SIZE = 44; // arrow button, px
const RING = 116; // text ring, px

export function ScrollCue() {
  return (
    <div className="group pointer-events-auto relative grid place-items-center" style={{ width: RING, height: RING }}>
      {/* the ring: hidden until hover; spins on the wrapper, colour steps on the svg */}
      <span
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ width: RING, height: RING }}
        aria-hidden
      >
        <span className="block h-full w-full animate-[spin_14s_linear_infinite]">
          <svg viewBox="0 0 100 100" className="cue-cycle h-full w-full !border-0 !bg-transparent !shadow-none">
            <defs>
              <path id="cue-ring" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
            </defs>
            <text fill="currentColor" style={{ font: '600 9.5px var(--font-geist-mono), monospace', letterSpacing: '0.3em' }}>
              <textPath href="#cue-ring">SCROLL TO ENTER · SCROLL TO ENTER ·</textPath>
            </text>
          </svg>
        </span>
      </span>
      {/* the bounce lifts the arrow up to 25% of its height, so sit it lower to bounce around the ring's centre */}
      <span className="animate-bounce" style={{ marginTop: SIZE * 0.25 }}>
        <span className="cue-cycle flex items-center justify-center rounded-full border-2 bg-ink/50 backdrop-blur-sm" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE * 0.45} height={SIZE * 0.45} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4v15M5 12.5l7 7 7-7" />
          </svg>
        </span>
      </span>
      <span className="sr-only">Scroll to enter</span>
    </div>
  );
}
