"use client";

/* The background of a page that is drawn with pictures: the clouds of the second, and the mountains of the third. */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FADE_MS, THEME_MS, ease } from "../drawing";
import { Clouds } from "./clouds";
import { Mountains } from "./mountains";
import type { Scene, View } from "./scene";

type SceneryProps = {
  of: "clouds" | "mountains";
  frameMargin: number;
  isLight: boolean;
  /** Whether its page is in view. It rests once it has faded out. */
  active: boolean;
  /** What to show where there is no graphics card to draw it. */
  fallback: ReactNode;
};

const SCENES = { clouds: Clouds, mountains: Mountains };
/** ms after the page has loaded that each gets ready, unless it is needed sooner: the first page has to come in smoothly */
const LATER = { clouds: 3200, mountains: 4200 };
/** ms its drawings take to come in */
const COMES_IN = 800;

export default function Scenery({ of, frameMargin, isLight, active, fallback }: SceneryProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ isLight, active });
  const sceneRef = useRef<{ change: (isLight: boolean) => void; run: (on: boolean) => void } | null>(null);
  const [wanted, setWanted] = useState(active);
  const [works, setWorks] = useState(true);
  /** goes up each time the graphics card comes back after having been taken away */
  const [round, setRound] = useState(0);

  if (active && !wanted) setWanted(true);
  useEffect(() => {
    if (wanted) return;
    let timer = 0;
    const soon = () => {
      timer = window.setTimeout(() => setWanted(true), LATER[of]);
    };
    if (document.readyState === "complete") soon();
    else window.addEventListener("load", soon, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", soon);
    };
  }, [of, wanted]);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!wanted || !box || !canvas) return;
    let scene: Scene;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
    try {
      if (!gl) throw new Error("no graphics card");
      scene = new SCENES[of](gl);
    } catch {
      setWorks(false);
      return;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let ready = false;
    let gone = false;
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
    const timers = { resize: 0, rest: 0, lost: 0 };

    const nightAt = (now: number) => from + (to - from) * ease((now - since) / THEME_MS);
    const view = (): View => ({ w, h, dpr, t, night: nightAt(performance.now()), behind: to });
    const wake = () => {
      awake = performance.now() + 1500;
    };
    const resize = () => {
      w = Math.max(1, box.clientWidth);
      h = Math.max(1, box.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      scene.fit(w, h);
      scene.draw(view());
      wake();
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
        scene.step(view(), dt);
      }
      scene.draw(view());
    };
    const rest = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    sceneRef.current = {
      change: (isLight) => {
        const now = performance.now();
        from = nightAt(now);
        to = isLight ? 0 : 1;
        since = now;
        wake();
        // at once, together with the page behind it
        if (frame) scene.draw(view());
      },
      run: (on) => {
        window.clearTimeout(timers.rest);
        if (!ready) return;
        if (!on) timers.rest = window.setTimeout(rest, FADE_MS + 100);
        else if (!frame) {
          scene.arrive();
          last = performance.now();
          wake();
          frame = requestAnimationFrame(tick);
        }
      },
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

    canvas.style.opacity = "0";
    scene
      .load()
      .then(() => {
        if (gone || gl.isContextLost()) return;
        resize();
        canvas.style.opacity = "";
        canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: COMES_IN, easing: "ease-out" });
        observer.observe(box);
        ready = true;
        sceneRef.current?.run(propsRef.current.active);
      })
      .catch(() => {
        if (!gone) setWorks(false);
      });
    still.addEventListener("change", wake);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onBack);
    return () => {
      gone = true;
      sceneRef.current = null;
      rest();
      Object.values(timers).forEach((id) => window.clearTimeout(id));
      observer.disconnect();
      still.removeEventListener("change", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
    };
  }, [of, wanted, round]);

  useEffect(() => {
    if (propsRef.current.isLight === isLight) return;
    propsRef.current.isLight = isLight;
    sceneRef.current?.change(isLight);
  }, [isLight]);

  useEffect(() => {
    propsRef.current.active = active;
    sceneRef.current?.run(active);
  }, [active]);

  if (!works) return fallback;
  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="pointer-events-none absolute overflow-hidden"
      style={{ inset: frameMargin + 1, opacity: active ? 1 : 0, transition: `opacity ${FADE_MS}ms ease` }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
