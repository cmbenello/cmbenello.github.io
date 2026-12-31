"use client";

/*
  What lies behind the pages: stars, then clouds, then mountains, and the
  serpent that swims through all of it, seen from above. It breaks through the
  stars, winds round the clouds and in between the ridges, and pushes aside
  what it touches. When the page changes it darts off and comes up again on
  the next one.
*/

import { useEffect, useRef, useState, type RefObject } from "react";
import { Air } from "./air";
import type { Body } from "./body";
import { CLOUD_PLATES, Clouds, cloudInk } from "./clouds";
import { DRIFT, REACH, sceneAt } from "./descent";
import { unit, type View } from "./gl";
import { Mountains, PEAK_PLATES, peakInk } from "./mountains";
import { Pace } from "./pace";
import { Plates, picture } from "./plates";
import { Quiet } from "./quiet";
import { Skin } from "./skin";
import { Serpent } from "./snake";
import { between, clamp, smoothstep } from "./math";
import { Stars } from "./stars";
import { DAY, NIGHT, ThemeFade } from "./theme";
import { Veil } from "./veil";

const MAX_DPR = 2;
/** pages scrolled before it sets off for the next one */
const LEAD = 0.1;
/** the pages, in order */
const STARS = 0;
const CLOUDS = 1;
const MOUNTAINS = 2;

/** everything that has to be built on the graphics card */
const outfit = (gl: WebGL2RenderingContext) => {
  const plates = new Plates(gl, [...CLOUD_PLATES, ...PEAK_PLATES]);
  return {
    plates,
    stars: new Stars(gl),
    clouds: new Clouds(gl, plates, 0),
    cloudRun: plates.run(),
    mountains: new Mountains(gl, CLOUD_PLATES.length),
    peakRun: plates.run(),
    veil: new Veil(gl),
    skin: new Skin(gl),
  };
};

type SceneryProps = {
  frameMargin: number;
  isLight: boolean;
  /** the page in view, sliding between 0, 1, 2, 3 as it scrolls */
  position: RefObject<number>;
  sections: RefObject<(HTMLElement | null)[]>;
  /** where the serpent is, for whatever else it can touch */
  body: RefObject<Body>;
  /** called when this browser can't draw it */
  onFail: () => void;
};

export default function Scenery({
  frameMargin,
  isLight,
  position,
  sections,
  body: bodyRef,
  onFail,
}: SceneryProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightRef = useRef<(light: boolean) => void>(() => {});
  /** goes up when the graphics card has to be set up again */
  const [round, setRound] = useState(0);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas) return;
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      failIfMajorPerformanceCaveat: true,
    });
    let kit: ReturnType<typeof outfit> | null = null;
    try {
      kit = gl && outfit(gl);
    } catch (error) {
      console.warn("Falling back to the plain backgrounds.", error);
    }
    if (!gl || !kit) {
      onFail();
      return;
    }
    const { plates, stars, clouds, cloudRun, mountains, peakRun, veil, skin } = kit;
    const body = bodyRef.current;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const air = new Air();
    const quiet = new Quiet();
    const serpent = new Serpent(quiet, {
      ready: (page) => ready[page],
      scene: (page) => {
        const [slid, seen] = sceneAt(position.current - page, h, still.matches);
        return [slid, seen];
      },
      things: (page) => {
        const prints = page === CLOUDS ? clouds.prints : mountains.prints;
        const some = page === CLOUDS ? clouds.open : mountains.near;
        return some.flatMap((i) => {
          if (!plates.plates[prints[i]?.plate]) return [];
          const print = () => prints[i];
          const core = page === CLOUDS ? () => plates.core(print()) : () => mountains.core(print());
          return [{
            print,
            core,
            hides: (x, y) => plates.covers(print(), x, y),
            lasts: () => (page === CLOUDS ? Infinity : mountains.lasts(i, clock[MOUNTAINS])),
          }];
        });
      },
    });
    const pace = new Pace();
    const fade = new ThemeFade(NIGHT);
    const field = gl.createTexture();

    let w = 1;
    let h = 1;
    let dpr = 1;
    /** seconds each scene has been seen for; they stand still out of sight */
    const clock = [0, 0, 0, 0];
    /** scenes ease in once there is something to draw */
    const arrived = [0, 0, 0, 1];
    const wanted = [true, false, false, true];
    const ready = [true, false, false, true];
    /** the page it is on, or on its way to */
    let page = 0;
    let before = position.current;
    /** with motion turned off: it has yet to find a place to lie */
    let restless = false;
    let last = performance.now();
    let raf = 0;
    let measureTimer = 0;
    let gone = false;
    /** the graphics card has dropped everything; the next round starts afresh */
    let lost = false;
    const born = last;
    const held = new Set<string>();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    unit(gl, "uAir");
    gl.bindTexture(gl.TEXTURE_2D, field);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    /** Fetches a scene's pictures, the first time they are needed. */
    const want = (scene: number) => {
      if (wanted[scene]) return;
      wanted[scene] = true;
      const [first, sources] =
        scene === CLOUDS ? [0, CLOUD_PLATES] as const : [CLOUD_PLATES.length, PEAK_PLATES] as const;
      Promise.allSettled(
        sources.map(async ({ src }, i) => {
          const img = await picture(src);
          if (!gone) plates.add(first + i, img);
        }),
      ).then(() => {
        if (gone) return;
        ready[scene] = true;
        if (scene === CLOUDS) scatterClouds();
        if (scene === page) restless = still.matches;
        resume();
      });
    };
    const scatterClouds = () => {
      if (!ready[CLOUDS]) return;
      const map = new Quiet();
      const section = sections.current[CLOUDS];
      if (section) {
        const box = frame.getBoundingClientRect();
        map.measure(section, box, w, h, section.getBoundingClientRect().top - box.top);
      }
      const spots = map.spots(6, Math.min(w, h) * 0.3);
      // where text leaves no room, some go behind it
      for (let i = 0; i < 60 && spots.length < 4; i++) {
        const spot = { x: between(0.2, 0.8) * w, y: between(0.12, 0.88) * h, room: 76 };
        if (spots.every((it) => Math.hypot(it.x - spot.x, it.y - spot.y) > 170)) spots.push(spot);
      }
      clouds.scatter(w, h, spots);
    };

    /** @param coming 1 or -1 to read a page that is still scrolling into place */
    const measure = (coming: -1 | 0 | 1) => {
      const section = sections.current[page];
      if (!section) return;
      const box = frame.getBoundingClientRect();
      const its = section.getBoundingClientRect();
      const top = coming > 0 ? its.top : coming < 0 ? its.bottom - h : box.top;
      quiet.measure(section, box, w, h, top - box.top);
    };
    const measureSoon = (delay = 260) => {
      window.clearTimeout(measureTimer);
      measureTimer = window.setTimeout(() => {
        measure(0);
        if (still.matches) serpent.lie();
      }, delay);
    };

    const setPage = (next: number, dir: -1 | 0 | 1) => {
      page = next;
      measure(dir);
      if (dir !== 0 && !still.matches) {
        serpent.travel(next);
        return;
      }
      serpent.settle(next);
      restless = still.matches;
    };

    const draw = (now: number) => {
      const theme = fade.at(now);
      const at = position.current;
      const view: View = {
        w, h, dpr, t: clock[0], night: theme.night, cols: air.cols, rows: air.rows,
      };
      const scenes = [0, 1, 2].map((i) => {
        const [slid, seen, away] = sceneAt(at - i, h, still.matches);
        return [slid, seen * smoothstep(0, 1, arrived[i]), away] as const;
      });
      const inView = (i: number) => scenes[i][1] > 0.002;

      unit(gl, "uAir");
      gl.bindTexture(gl.TEXTURE_2D, field);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, air.cols, air.rows, 0, gl.RGBA, gl.FLOAT, air.field);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (inView(STARS)) stars.draw(view, scenes[STARS]);
      if (inView(CLOUDS)) {
        clouds.drawGlow(view, scenes[CLOUDS]);
        cloudRun.set(clouds.prints);
        cloudRun.draw(view, scenes[CLOUDS], cloudInk(theme.night));
      }
      if (inView(MOUNTAINS)) {
        const v = { ...view, t: clock[MOUNTAINS] };
        mountains.drawLines(v, scenes[MOUNTAINS]);
        peakRun.set(mountains.prints);
        peakRun.draw(v, scenes[MOUNTAINS], peakInk(theme.night), mountains.top);
        mountains.drawMist(v, scenes[MOUNTAINS], clock[MOUNTAINS], still.matches);
      }

      if (restless) return;
      if (!serpent.visible) return;
      const box = serpent.bounds();
      if (box) {
        veil.draw(view, box, () => {
          if (inView(CLOUDS)) cloudRun.draw(view, scenes[CLOUDS], null);
          if (inView(MOUNTAINS)) {
            const v = { ...view, t: clock[MOUNTAINS] };
            peakRun.draw(v, scenes[MOUNTAINS], null, mountains.top);
            mountains.drawMist(v, scenes[MOUNTAINS], clock[MOUNTAINS], still.matches, true);
          }
        });
      }
      for (const { rings, count, figure } of serpent.ways) skin.draw(view, rings, count, figure, theme);
    };

    const tick = (now: number) => {
      raf = 0;
      if (held.size > 0) return;
      // the first frame after a pause can be stamped earlier than its start
      const dt = clamp((now - last) / 1000, 0, 0.05);
      if (pace.frame(now - last)) resize();
      last = now;
      const at = position.current;
      const moved = at - before;
      const slide = still.matches ? 0 : -moved * DRIFT * h;
      before = at;
      if (moved !== 0) {
        if (Math.abs(moved) > 0.9 || now - born < 700) {
          setPage(Math.round(at), 0);
        } else {
          if (moved > 0 && at > page + LEAD) setPage(Math.min(page + 1, Math.ceil(at)), 1);
          else if (moved < 0 && at < page - LEAD) setPage(Math.max(page - 1, Math.floor(at)), -1);
        }
      }

      let easing = false;
      for (let i = 0; i < clock.length; i++) {
        if (Math.abs(at - i) >= REACH) continue;
        want(i);
        if (!still.matches) clock[i] += dt;
        if (ready[i] && arrived[i] < 1) {
          arrived[i] = Math.min(1, arrived[i] + dt / 0.9);
          easing = true;
        }
      }
      const { night } = fade.at(now);
      if (Math.abs(at - CLOUDS) < REACH) clouds.step(still.matches ? 0 : dt, clock[CLOUDS], night);
      if (Math.abs(at - MOUNTAINS) < REACH) mountains.step(clock[MOUNTAINS], night, still.matches);

      if (restless && moved === 0) {
        serpent.rest();
        restless = false;
      }
      if (!still.matches) {
        serpent.step(dt);
        serpent.press(body);
        if (at < 3 && dt > 0) air.step(dt, body, slide);
      }
      draw(now);
      if (still.matches && moved === 0 && fade.done && !easing) return;
      raf = requestAnimationFrame(tick);
    };
    const resume = () => {
      if (raf !== 0 || held.size > 0 || lost) return;
      last = performance.now();
      pace.rest();
      raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      const nw = Math.max(1, frame.clientWidth);
      const nh = Math.max(1, frame.clientHeight);
      const nd = Math.min(window.devicePixelRatio || 1, MAX_DPR) * pace.sharp;
      if (nw === w && nh === h && nd === dpr) return;
      const wider = nw !== w || Math.abs(nh - h) > 120;
      w = nw;
      h = nh;
      dpr = nd;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      air.resize(w, h);
      mountains.resize(w, h);
      serpent.size(w, h);
      // a phone's address bar sliding away is no reason to shuffle the sky
      if (wider) {
        stars.scatter(w, h);
        scatterClouds();
        serpent.settle(page);
      }
      measure(0);
      restless = still.matches;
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
    const onLost = (event: Event) => {
      // promises to pick up again once the graphics card is back
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onBack = () => setRound((n) => n + 1);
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
    document.addEventListener("visibilitychange", resume);
    still.addEventListener("change", onStill);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onBack);
    resize();
    setPage(Math.round(position.current), 0);
    // once more when the text has finished sliding in
    measureSoon(1600);
    // the rest of the pictures, once the page has settled
    const later = window.setTimeout(() => {
      want(CLOUDS);
      want(MOUNTAINS);
    }, 2200);

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(measureTimer);
      window.clearTimeout(later);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("effects-pause", onPause);
      document.removeEventListener("visibilitychange", resume);
      still.removeEventListener("change", onStill);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      body.count = 0;
    };
  }, [position, sections, bodyRef, onFail, round]);

  useEffect(() => {
    lightRef.current(isLight);
  }, [isLight, round]);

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
