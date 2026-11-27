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
  proof: string[];
};

export const PILLARS: Pillar[] = [
  {
    id: "swe",
    name: "Engineering",
    tag: "Systems that hold up.",
    color: "#6e8bff",
    proof: [
      "AutoTrade V4 · live, 9 risk gates, 1,400+ tests",
      "OpenCal · offline-first AI app on Google Play",
      "LumaDent · computer vision under 2mm of error",
    ],
  },
  {
    id: "safety",
    name: "AI Safety",
    tag: "Models you can trust.",
    color: "#b26bff",
    proof: [
      "Red-teamed Qwen 2.5 with a 15-case GCG benchmark",
      "Frontier VLM evals · 2,000+ samples audited",
      "LLMuminate · checks chatbot claims against PubMed",
    ],
  },
  {
    id: "product",
    name: "Product",
    tag: "Things people actually use.",
    color: "#7dffb3",
    proof: [
      "GiftSpark · ~$10K revenue, 8 enterprise clients",
      "Classify · grew 150K → 250K+ downloads",
      "SlatePath · 7-person team, 300 users",
    ],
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
        scx += (cx - scx) * 0.22;
        scy += (cy - scy) * 0.22;
      }
      el.style.setProperty(
        "--p",
        reduced ? "0.5" : clamp01((h - r.top) / (h + r.height)).toFixed(4),
      );
      el.style.setProperty("--mx", reduced ? "0" : mx.toFixed(4));
      el.querySelectorAll<HTMLElement>("[data-spot]").forEach((n) => {
        const b = n.getBoundingClientRect();
        n.style.setProperty("--sx", `${(scx - b.left).toFixed(1)}px`);
        n.style.setProperty("--sy", `${(scy - b.top).toFixed(1)}px`);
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

function Proof({ p }: { p: Pillar }) {
  return (
    <ul className="grid gap-2 md:grid-cols-3 md:gap-8">
      {p.proof.map((line) => (
        <li
          key={line}
          className="flex items-start gap-3 text-base leading-snug text-paper/85 sm:text-lg"
        >
          <span
            className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ background: p.color, boxShadow: `0 0 10px ${p.color}` }}
            aria-hidden
          />
          {line}
        </li>
      ))}
    </ul>
  );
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
      <div
        className={`${WRAP} flex flex-col justify-between gap-6 md:flex-row md:items-end`}
      >
        <div>
          <h2 className="font-display text-4xl font-bold leading-[0.95] tracking-tight text-paper sm:text-6xl">
            What are you hiring for?
          </h2>
          <p className="mt-4 max-w-[46ch] text-lg leading-snug text-paper/80">
            I work across three things. Pick one and the work below re-sorts
            around it.
          </p>
        </div>
        <p className="min-h-[1.5em] text-base text-paper/70" aria-live="polite">
          {active ? (
            <>
              <span style={{ color: active.color }}>{active.name}</span>{" "}
              projects now lead the work below ↓
              <button
                type="button"
                onClick={() => onPick("all")}
                className="ml-3 underline decoration-paper/30 underline-offset-4 hover:text-paper"
              >
                Show everything
              </button>
            </>
          ) : (
            "Showing everything."
          )}
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="What are you hiring for?"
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
                    "--sy": "-9999px", // starts on a repeat boundary (the word at the left edge), drifts ±30vw with scroll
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

      <div className={WRAP}>
        <div className="mt-16 min-h-[5.5rem]">
          {active ? (
            <div key={active.id} className="animate-[fadeUp_.5s_ease-out]">
              <Proof p={active} />
            </div>
          ) : (
            <p className="text-lg text-paper/60">
              Sweep the light across a band, click to put that side of my work
              first.
            </p>
          )}
        </div>
        <p className="mt-12 text-base leading-relaxed text-paper/70 sm:mt-16 sm:text-lg">
          Recently at <span className="text-paper">GiftSpark</span>,{" "}
          <span className="text-paper">SlatePath.ai</span>,{" "}
          <span className="text-paper">LumaDent</span>,{" "}
          <span className="text-paper">Georgia Tech OIT</span>,{" "}
          <span className="text-paper">Handshake AI</span> and the{" "}
          <span className="text-paper">
            AI Safety Initiative at Georgia Tech
          </span>
          .
        </p>
      </div>
    </div>
  );
}
