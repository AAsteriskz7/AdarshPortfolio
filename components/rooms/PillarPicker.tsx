"use client";

/* Act II: the three pillars, which double as the lens picker ("torch bands").
   Three huge outlined bands slide against each other as you scroll; the cursor is a torch
   that fills the letters with colour; clicking a band floods it and re-sorts the work
   further down the page (corridor + reel) so that pillar's projects lead.

   Parallax runs off CSS variables set on the root each frame (no React re-renders):
     --p        0→1 as the section scrolls through the viewport
     --mx       smoothed cursor x, -1…1
     --sx/--sy  cursor position relative to each [data-spot] element (the torch)  */

import { useEffect, useRef, type CSSProperties } from "react";
import type { LensOrAll } from "@/data/types";

export type PillarLens = Extract<
  LensOrAll,
  "all" | "swe" | "safety" | "product"
>;
type Pillar = {
  id: Exclude<PillarLens, "all">;
  name: string;
  tag: string;
  color: string;
};

export const PILLARS: Pillar[] = [
  {
    id: "swe",
    name: "Engineering",
    tag: "Systems that hold up.",
    color: "#6e8bff",
  },
  {
    id: "safety",
    name: "AI Safety",
    tag: "Models you can trust.",
    color: "#b26bff",
  },
  {
    id: "product",
    name: "Product",
    tag: "Things people actually use.",
    color: "#7dffb3",
  },
];

export function readLens(): PillarLens {
  const q = new URLSearchParams(window.location.search).get("lens");
  return q === "swe" || q === "safety" || q === "product" ? q : "all";
}

type Props = { lens: PillarLens; onPick: (l: PillarLens) => void };

const WRAP = "mx-auto w-full max-w-[1480px] px-5 sm:px-10";
const INK = "#08090d";
const TORCH =
  "radial-gradient(circle 200px at var(--sx) var(--sy), #000 22%, transparent 72%)";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const matrixOf = (n: Element) => {
  const t = getComputedStyle(n).transform;
  return t && t !== "none" ? new DOMMatrix(t) : new DOMMatrix();
};

/** Map a viewport point into the untransformed local space of a torch strip.
    The strip only translates; its parent band is rotated + skewed around its centre,
    so a plain bounding-box offset drifts badly along a strip several screens wide. */
function toLocal(strip: HTMLElement, x: number, y: number) {
  if (x < -9000) return { x: -9999, y: -9999 };
  const band = strip.parentElement!;
  const r = band.getBoundingClientRect(); // its centre is the transformed centre
  const p = matrixOf(band)
    .inverse()
    .transformPoint(
      new DOMPoint(x - (r.left + r.width / 2), y - (r.top + r.height / 2)),
    );
  const inBand = {
    x: p.x + band.offsetWidth / 2,
    y: p.y + band.offsetHeight / 2,
  };
  return {
    x: inBand.x - strip.offsetLeft - matrixOf(strip).m41,
    y: inBand.y - strip.offsetTop,
  };
}

function useStage<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let raf = 0;
    let tx = 0;
    let mx = 0;
    let cx = -9999,
      cy = -9999,
      scx = -9999,
      scy = -9999;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      cx = e.clientX;
      cy = e.clientY;
      if (scx < -9000) {
        scx = cx;
        scy = cy;
      }
    };
    const onLeave = () => {
      tx = 0;
      cx = cy = scx = scy = -9999;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = el.getBoundingClientRect();
      const h = window.innerHeight;
      if (r.bottom < -100 || r.top > h + 100) return;
      mx += (tx - mx) * 0.07;
      if (scx > -9000) {
        scx += (cx - scx) * 0.45;
        scy += (cy - scy) * 0.45;
      }
      el.style.setProperty(
        "--p",
        reduced ? "0.5" : clamp01((h - r.top) / (h + r.height)).toFixed(4),
      );
      el.style.setProperty("--mx", reduced ? "0" : mx.toFixed(4));
      el.querySelectorAll<HTMLElement>("[data-spot]").forEach((n) => {
        const p = toLocal(n, scx, scy);
        n.style.setProperty("--sx", `${p.x.toFixed(1)}px`);
        n.style.setProperty("--sy", `${p.y.toFixed(1)}px`);
      });
    };
    tick();
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);
  return ref;
}

function BandRow({
  p,
  mode,
}: {
  p: Pillar;
  mode: "outline" | "torch" | "picked";
}) {
  const word: CSSProperties =
    mode === "picked"
      ? { color: INK }
      : mode === "torch"
        ? { color: p.color, textShadow: `0 0 40px ${p.color}88` }
        : {
            color: "transparent",
            WebkitTextStroke: "1.5px rgba(241,240,234,.55)",
          };
  const tag =
    mode === "picked"
      ? INK
      : mode === "torch"
        ? p.color
        : "rgba(241,240,234,.32)";
  return (
    <>
      {Array.from({ length: 6 }, (_, k) => (
        <span key={k} className="flex items-center gap-10" aria-hidden={k > 0}>
          <span
            className="font-display text-[15vw] font-extrabold uppercase leading-[0.95] tracking-tight md:text-[9vw]"
            style={word}
          >
            {p.name}
          </span>
          <span
            className="font-editorial text-[7vw] italic md:text-[3.4vw]"
            style={{ color: tag }}
          >
            {p.tag}
          </span>
        </span>
      ))}
    </>
  );
}

export function PillarPicker({ lens, onPick }: Props) {
  const ref = useStage<HTMLDivElement>();
  const active = PILLARS.find((p) => p.id === lens);
  return (
    <div
      ref={ref}
      style={{ "--p": 0.5, "--mx": 0 } as CSSProperties}
      className="pb-28 pt-16 sm:pb-36 sm:pt-24"
    >
      <div className={WRAP}>
        <h2 className="font-display text-4xl font-bold leading-[0.95] tracking-tight text-paper sm:text-6xl">
          What brings you here?
        </h2>
        <p className="mt-5 max-w-[44ch] text-xl font-medium leading-snug text-paper [text-shadow:0_0_2px_rgba(8,9,13,0.9),0_2px_24px_rgba(8,9,13,0.95)] sm:text-2xl">
          Engineering, AI safety and product. Pick one and the page re‑sorts
          around it.
        </p>
        {/* screen readers still hear the re-sort; clicking a picked band again resets it */}
        <p className="sr-only" aria-live="polite">
          {active
            ? `${active.name} projects now lead the work below.`
            : "Showing all work."}
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="What brings you here?"
        className="mt-16 flex flex-col"
      >
        {PILLARS.map((p, i) => {
          const on = lens === p.id;
          const dim = lens !== "all" && !on;
          const dir = i % 2 ? 1 : -1;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${p.name}: ${p.tag}`}
              onClick={() => onPick(on ? "all" : p.id)}
              className={`group relative -my-px block w-[108%] -translate-x-[4%] overflow-hidden border-y py-3 text-left transition-[background-color,opacity] duration-500 ${dim ? "opacity-50 hover:opacity-100" : ""}`}
              style={{
                background: on ? p.color : "rgba(8,9,13,.72)",
                borderColor: on ? p.color : "rgba(241,240,234,.14)",
                transform: `rotate(${[-2.2, 1.6, -1.1][i]}deg) skewX(calc(var(--mx) * ${dir * 4}deg))`,
              }}
            >
              <span
                data-spot
                className="relative flex w-max items-center gap-10 whitespace-nowrap will-change-transform"
                style={
                  {
                    "--sx": "-9999px",
                    "--sy": "-9999px",
                    // starts on a repeat boundary (the word at the left edge), drifts ±30vw with scroll
                    transform: `translate3d(calc(-100% / 6 + 4vw + (var(--p) - 0.5) * ${dir * 60}vw), 0, 0)`,
                  } as CSSProperties
                }
              >
                {on ? (
                  <BandRow p={p} mode="picked" />
                ) : (
                  <>
                    <BandRow p={p} mode="outline" />
                    {/* the torch: a filled copy, masked to a circle around the cursor */}
                    <span
                      aria-hidden
                      className="absolute inset-0 flex items-center gap-10"
                      style={{ WebkitMaskImage: TORCH, maskImage: TORCH }}
                    >
                      <BandRow p={p} mode="torch" />
                    </span>
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
