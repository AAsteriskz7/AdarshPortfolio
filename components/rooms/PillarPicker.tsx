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
import b from "./Blob.module.css";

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

/** "Showing: AI Safety ✕" in a section's heading while a pillar is picked; ✕ goes back to everything */
export function LensChip({ lens, what = "first" }: { lens: PillarLens; what?: "first" | "only" }) {
  const p = PILLARS.find((x) => x.id === lens);
  if (!p) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("lenspick", { detail: "all" }))}
      className="pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold transition-colors hover:bg-paper/10"
      style={{ borderColor: p.color, color: p.color }}
      aria-label={`Showing ${p.name} ${what === "only" ? "only" : "first"}. Show everything instead.`}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
      {what === "only" ? `Only ${p.name}` : `${p.name} first`}
      <span aria-hidden className="opacity-70">✕</span>
    </button>
  );
}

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
    let ty = 0;
    let mx = 0;
    let my = 0;
    let cx = -9999,
      cy = -9999,
      scx = -9999,
      scy = -9999;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      cx = e.clientX;
      cy = e.clientY;
      if (scx < -9000) {
        scx = cx;
        scy = cy;
      }
    };
    const onLeave = () => {
      tx = ty = 0;
      cx = cy = scx = scy = -9999;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = el.getBoundingClientRect();
      const h = window.innerHeight;
      if (r.bottom < -100 || r.top > h + 100) return;
      mx += (tx - mx) * 0.07;
      my += (ty - my) * 0.07;
      if (scx > -9000) {
        scx += (cx - scx) * 0.45;
        scy += (cy - scy) * 0.45;
      }
      el.style.setProperty(
        "--p",
        // pinned: 0 when the section reaches the top, 1 when it is about to release
        reduced
          ? "0.5"
          : clamp01(-r.top / Math.max(1, r.height - h)).toFixed(4),
      );
      el.style.setProperty("--mx", reduced ? "0" : mx.toFixed(4));
      el.style.setProperty("--my", reduced ? "0" : my.toFixed(4));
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

/** Our blob character: one soft shape, two eyes; takes the picked pillar's colour. */
function Blob({ lens }: { lens: PillarLens }) {
  const active = PILLARS.find((p) => p.id === lens);
  // bounce on every pick without remounting (a remount restarts the shape morph = a "new" blob)
  const pop = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    pop.current?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.1) rotate(-4deg)", offset: 0.4 },
        { transform: "scale(1)" },
      ],
      { duration: 600, easing: "cubic-bezier(.3,1.6,.5,1)" },
    );
  }, [lens]);

  // look at the cursor: direction from the blob's own centre, eased, written as --lx/--ly
  const look = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = look.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let tx = 0,
      ty = 0,
      lx = 0,
      ly = 0,
      raf = 0;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const reach = Math.max(260, r.width * 2.2); // full turn once the cursor is this far away
      tx = Math.max(-1, Math.min(1, dx / reach));
      ty = Math.max(-1, Math.min(1, dy / reach));
    };
    const onLeave = () => (tx = ty = 0);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      lx += (tx - lx) * 0.12;
      ly += (ty - ly) * 0.12;
      el.style.setProperty("--lx", lx.toFixed(4));
      el.style.setProperty("--ly", ly.toFixed(4));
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

  return (
    <div
      aria-hidden
      className="pointer-events-none relative mb-4 w-[76px] sm:w-[96px] lg:absolute lg:right-[12%] lg:top-1/2 lg:mb-0 lg:w-[clamp(140px,13vw,210px)] lg:-translate-y-1/2"
    >
      <div
        ref={look}
        className={b.wrap}
        style={
          {
            "--glow": active ? `${active.color}66` : "rgba(150,120,255,.35)",
            "--lx": 0,
            "--ly": 0,
            // the whole body leans and drifts a little toward the cursor
            transform:
              "translate(calc(var(--lx) * 6px), calc(var(--ly) * 5px)) rotate(calc(var(--lx) * 3deg))",
          } as CSSProperties
        }
      >
        <div ref={pop} className={b.pop}>
          <div className={b.body}>
            <span
              className={b.fill}
              style={{
                background:
                  "linear-gradient(140deg, #b26bff, #6e8bff 55%, #7dffb3)",
                opacity: active ? 0 : 1,
              }}
            />
            {PILLARS.map((p) => (
              <span
                key={p.id}
                className={b.fill}
                style={{
                  // same soft shading as the resting gradient, so it's still the same blob
                  background: `linear-gradient(140deg, color-mix(in srgb, ${p.color} 70%, #fff), ${p.color} 50%, color-mix(in srgb, ${p.color} 75%, #000))`,
                  opacity: active?.id === p.id ? 1 : 0,
                }}
              />
            ))}
            <span className={b.shine} />
            <span
              className={b.face}
              style={{
                transform:
                  "translate(calc(var(--lx) * 14%), calc(var(--ly) * 8%))",
              }}
            >
              <span className={b.eyes}>
                <span className={`${b.eye} ${active ? b.excited : ""}`} />
                <span className={`${b.eye} ${active ? b.excited : ""}`} />
              </span>
              <span className={`${b.mouth} ${active ? b.mouthOn : ""}`} />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PillarPicker({ lens, onPick }: Props) {
  const ref = useStage<HTMLDivElement>();
  const active = PILLARS.find((p) => p.id === lens);
  return (
    <div
      ref={ref}
      style={{ "--p": 0, "--mx": 0, "--my": 0 } as CSSProperties}
      className="relative h-[240vh]"
    >
      {/* pinned for ~1.4 screens: the page holds still and your scroll slides the bands */}
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-x-clip pt-16">
        <div className={`${WRAP} relative`}>
          <Blob lens={lens} />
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
          className="mt-10 flex flex-col sm:mt-14"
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
                  background: on ? p.color : "rgba(8,9,13,.12)", // see-through, so the dot river shows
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
                      // starts on a repeat boundary (the word at the left edge), drifts ±40vw across the pin
                      transform: `translate3d(calc(-100% / 6 + 4vw + (var(--p) - 0.5) * ${dir * 80}vw), 0, 0)`,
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
    </div>
  );
}
