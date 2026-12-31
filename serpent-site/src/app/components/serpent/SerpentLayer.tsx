"use client";

/*
  The serpent that lives behind the pages, seen from above. It is one creature
  across the whole site: it parts the stars on the first page, leads the way
  when the page changes, and grows from a plain snake into a hooded one.
*/

import { useEffect, useRef, type RefObject } from "react";
import { DRIFT } from "./descent";
import { drawSerpent, lerp } from "./draw";
import { Quiet } from "./quiet";
import { Serpent } from "./snake";
import { DAY, NIGHT, ThemeFade } from "./theme";
import type { Wake } from "./wake";

const MAX_DPR = 2;
/** pages scrolled before it sets off for the next one */
const LEAD = 0.1;

type SerpentLayerProps = {
  frameMargin: number;
  isLight: boolean;
  /** the page in view, sliding between 0, 1, 2, 3 as it scrolls */
  position: RefObject<number>;
  sections: RefObject<(HTMLElement | null)[]>;
  /** where the star field reads the body from */
  wake: RefObject<Wake>;
};

export default function SerpentLayer({
  frameMargin,
  isLight,
  position,
  sections,
  wake,
}: SerpentLayerProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightRef = useRef<(light: boolean) => void>(() => {});

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!frame || !canvas || !ctx) return;
    const felt = wake.current;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const serpent = new Serpent();
    const quiet = new Quiet();
    const fade = new ThemeFade(NIGHT);

    let w = 1;
    let h = 1;
    let t = 0;
    /** the page it is on, or on its way to */
    let page = 0;
    let before = position.current;
    let last = performance.now();
    let raf = 0;
    let measureTimer = 0;
    const born = last;
    const held = new Set<string>();
    /** what was drawn last frame, to be wiped */
    let drawn: [number, number, number, number] | null = null;

    serpent.room = quiet.at;

    /** @param coming 1 or -1 to read a page that is still scrolling into place */
    const measure = (coming: -1 | 0 | 1) => {
      const section = sections.current[page];
      if (!section) return;
      const box = frame.getBoundingClientRect();
      const its = section.getBoundingClientRect();
      const top = coming > 0 ? its.top : coming < 0 ? its.bottom - h : box.top;
      quiet.measure(section, box.left, top, w, h);
    };
    const measureSoon = (delay = 260) => {
      window.clearTimeout(measureTimer);
      measureTimer = window.setTimeout(() => measure(0), delay);
    };

    const setPage = (next: number, dir: -1 | 0 | 1) => {
      page = next;
      measure(dir);
      if (dir !== 0 && !still.matches) {
        serpent.travel(next, dir);
        return;
      }
      serpent.settle(next);
      if (still.matches) serpent.rest();
    };

    const draw = (now: number) => {
      // the star field drifts as the page scrolls; it wants the body in its own terms
      serpent.press(felt, position.current * DRIFT * h);
      if (drawn) ctx.clearRect(...drawn);
      drawn = null;
      if (!serpent.visible) return;
      const theme = fade.at(now);
      // its markings add ink, so it eases off as they grow in, to stay as faint as it
      // began; on a phone it can't help passing behind the text, so it is fainter there
      const strength =
        lerp(0.54, 0.58, theme.night) *
        lerp(1, 0.75, Math.min(1, serpent.stage)) *
        (w < 600 ? 0.8 : 1);
      drawSerpent(ctx, serpent.spine, serpent.stage, t, theme, strength);
      drawn = serpent.bounds();
    };

    const tick = (now: number) => {
      raf = 0;
      if (held.size > 0) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const at = position.current;
      const moved = at - before;
      before = at;
      if (moved !== 0) {
        if (Math.abs(moved) > 0.9 || now - born < 700) {
          setPage(Math.round(at), 0);
        } else {
          if (!still.matches) serpent.carry(-moved * DRIFT * h);
          if (moved > 0 && at > page + LEAD) setPage(Math.min(page + 1, Math.ceil(at)), 1);
          else if (moved < 0 && at < page - LEAD) setPage(Math.max(page - 1, Math.floor(at)), -1);
        }
      }
      if (still.matches) {
        draw(now);
        if (moved === 0 && fade.done) return;
      } else {
        t += dt;
        serpent.step(dt);
        draw(now);
      }
      raf = requestAnimationFrame(tick);
    };
    const resume = () => {
      if (raf !== 0 || held.size > 0) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      w = Math.max(1, frame.clientWidth);
      h = Math.max(1, frame.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawn = null;
      serpent.resize(w, h);
      measure(0);
      if (still.matches) serpent.rest();
      resume();
    };

    const onScroll = () => {
      measureSoon();
      resume();
    };
    const onClick = () => measureSoon();
    const onPause = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string; active?: boolean }>).detail;
      if (!detail) return;
      const source = detail.source || "unknown";
      if (detail.active) held.add(source);
      else held.delete(source);
      resume();
    };
    const onStill = () => {
      setPage(page, 0);
      resume();
    };
    lightRef.current = (light) => {
      fade.set(light ? DAY : NIGHT, performance.now());
      resume();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("click", onClick, true);
    window.addEventListener("effects-pause", onPause);
    still.addEventListener("change", onStill);
    resize();
    setPage(Math.round(position.current), 0);
    // once more when the text has finished sliding in
    measureSoon(1600);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(measureTimer);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("effects-pause", onPause);
      still.removeEventListener("change", onStill);
      felt.samples = [];
    };
  }, [position, sections, wake]);

  useEffect(() => {
    lightRef.current(isLight);
  }, [isLight]);

  return (
    <div
      ref={frameRef}
      aria-hidden="true"
      className="pointer-events-none absolute overflow-hidden"
      style={{ inset: frameMargin + 1 }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
