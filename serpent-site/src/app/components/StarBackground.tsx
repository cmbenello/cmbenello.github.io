"use client";

/* The first page's background: a sky of stars that slow currents carry along. */

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Sky, type View } from "./stars/sky";
import { TextMap } from "./stars/textmap";

type StarBackgroundProps = {
  frameMargin: number;
  isLight: boolean;
  /** Whether its page is in view. It rests once it has faded out. */
  active: boolean;
  scroller: RefObject<HTMLElement | null>;
  sections: RefObject<(HTMLElement | null)[]>;
  /** What to show where there is no graphics card to draw it. */
  fallback: ReactNode;
};

/** ms the page takes to change theme, and to fade out */
const THEME_MS = 700;
const FADE_MS = 600;

/** CSS `ease`, so that the stars keep in step with the page's own colours */
const ease = (x: number) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bezier = (a: number, b: number, u: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (bezier(0.25, 0.25, middle) < x) low = middle;
    else high = middle;
  }
  return bezier(0.1, 1, low);
};

export default function StarBackground({ frameMargin, isLight, active, scroller, sections, fallback }: StarBackgroundProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ isLight, active });
  const skyRef = useRef<{ change: (isLight: boolean) => void; run: (on: boolean) => void } | null>(null);
  const [works, setWorks] = useState(true);
  /** goes up each time the graphics card comes back after having been taken away */
  const [round, setRound] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const pages = scroller.current;
    if (!box || !canvas || !pages) return;
    let sky: Sky;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
    try {
      if (!gl) throw new Error("no graphics card");
      sky = new Sky(gl);
    } catch {
      setWorks(false);
      return;
    }

    const map = new TextMap();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let dpr = 1;
    let t = 0;
    let last = 0;
    let frame = 0;
    /** the theme: 1 = dark */
    let from = propsRef.current.isLight ? 0 : 1;
    let to = from;
    let since = -THEME_MS;
    /** until when to draw for those who prefer no motion: they get a new picture only when something has changed */
    let awake = 0;
    const timers = { measure: 0, resize: 0, rest: 0, lost: 0 };

    const nightAt = (now: number) => from + (to - from) * ease((now - since) / THEME_MS);
    const view = (): View => ({ w, h, dpr, t, night: nightAt(performance.now()), scrolled: pages.scrollTop });
    const clear = (x: number, y: number) => map.at(x, y + pages.scrollTop);
    const wake = () => {
      awake = performance.now() + 1500;
    };

    const measure = () => {
      wake();
      map.measure(sections.current.slice(0, 2), pages.scrollTop, box.getBoundingClientRect());
      sky.around(map);
    };
    const measureSoon = (delay: number) => {
      window.clearTimeout(timers.measure);
      timers.measure = window.setTimeout(measure, delay);
    };

    const resize = () => {
      w = Math.max(1, box.clientWidth);
      h = Math.max(1, box.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      sky.fill(w, h);
      measure();
      sky.draw(view());
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // on fast screens every other picture is enough
      if (now - last < 10) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (still.matches) {
        if (now > awake) return;
      } else {
        t += dt;
        sky.step(view(), dt, clear);
      }
      sky.draw(view());
    };
    const rest = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    skyRef.current = {
      change: (isLight) => {
        const now = performance.now();
        from = nightAt(now);
        to = isLight ? 0 : 1;
        since = now;
        wake();
      },
      run: (on) => {
        window.clearTimeout(timers.rest);
        if (!on) timers.rest = window.setTimeout(rest, FADE_MS + 100);
        else if (!frame) {
          last = performance.now();
          wake();
          frame = requestAnimationFrame(tick);
        }
      },
    };

    const onScroll = () => {
      if (!frame) return;
      wake();
      measureSoon(300);
    };
    const observer = new ResizeObserver(() => {
      // while the window is dragged the last picture is stretched. Once that is over, it comes back at its new size
      window.clearTimeout(timers.resize);
      timers.resize = window.setTimeout(() => {
        if (box.clientWidth === w && box.clientHeight === h) return;
        resize();
        canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" });
      }, 150);
    });
    const onLost = (event: Event) => {
      event.preventDefault();
      rest();
      timers.lost = window.setTimeout(() => {
        if (gl.isContextLost()) setWorks(false);
      }, 5000);
    };
    const onBack = () => setRound((count) => count + 1);

    resize();
    // and again once the text has come up and the fonts are there
    measureSoon(2900);
    skyRef.current.run(propsRef.current.active);
    observer.observe(box);
    still.addEventListener("change", wake);
    pages.addEventListener("scroll", onScroll, { capture: true, passive: true });
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onBack);
    return () => {
      skyRef.current = null;
      rest();
      Object.values(timers).forEach((id) => window.clearTimeout(id));
      observer.disconnect();
      still.removeEventListener("change", wake);
      pages.removeEventListener("scroll", onScroll, true);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
    };
  }, [round, works, scroller, sections]);

  useEffect(() => {
    if (propsRef.current.isLight === isLight) return;
    propsRef.current.isLight = isLight;
    skyRef.current?.change(isLight);
  }, [isLight]);

  useEffect(() => {
    propsRef.current.active = active;
    skyRef.current?.run(active);
  }, [active]);

  if (!works) return fallback;
  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="pointer-events-none absolute overflow-hidden"
      style={{ inset: frameMargin + 1 }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
