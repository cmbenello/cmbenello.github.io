"use client";

import { type ReactNode, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

/*
  The box every figure sits in, all the same size. They play like GIFs: each one
  starts by itself as soon as it comes on screen, stops for a moment on its finished
  picture, and goes again. Two never start together, so they don't move in step: when
  several come on screen at once, they start from the top down. A click pauses one.

  The figure inside is the finished picture, and stays that way without JavaScript,
  on paper, and for anyone who asks their device for less motion.

  `draw` repaints it for a moment between 0 (the start) and 1 (finished). Anything
  that should fade out before it starts over takes its opacity from --shown.
*/

// All in seconds.
const REST = 1.5; // on the finished picture
const FADE = 0.4;
const APART = 1; // at least this long from one figure's start to the next one's

const starts = { last: -Infinity }; // when any of them last started, in milliseconds

// One observer for all of them, because it reports them in page order.
const watched = new Map<Element, (onScreen: boolean) => void>();
let observer: IntersectionObserver | undefined;

function watch(box: Element, onChange: (onScreen: boolean) => void) {
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) watched.get(entry.target)?.(entry.isIntersecting);
  });
  watched.set(box, onChange);
  observer.observe(box);
  return () => {
    observer?.unobserve(box);
    watched.delete(box);
  };
}

const LESS_MOTION = "(prefers-reduced-motion: reduce)";
const watchMotion = (onChange: () => void) => {
  const query = window.matchMedia(LESS_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const motionIsFine = () => !window.matchMedia(LESS_MOTION).matches;

export function Loop({
  seconds,
  draw,
  children,
}: {
  seconds: number;
  draw: (moment: number) => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const clock = useRef(seconds + REST); // below zero while it fades out, and it starts over at the end
  const [paused, setPaused] = useState(false);
  const moves = useSyncExternalStore(watchMotion, motionIsFine, () => false);

  const paint = useEffectEvent((time: number) => {
    draw(time < 0 ? 1 : Math.min(time / seconds, 1));
    box.current?.style.setProperty("--shown", String(time < 0 ? -time / FADE : 1));
  });
  const advance = useEffectEvent((now: number, elapsed: number) => {
    clock.current += elapsed;
    if (clock.current >= seconds + REST) {
      if (now - starts.last < APART * 1000) return;
      starts.last = now;
      clock.current = -FADE;
    }
    paint(clock.current);
  });

  useEffect(() => {
    if (!moves) return;
    const finish = () => paint(seconds);
    window.addEventListener("beforeprint", finish);
    return () => {
      window.removeEventListener("beforeprint", finish);
      finish();
    };
  }, [moves, seconds]);

  useEffect(() => {
    if (!moves || paused || !box.current) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      // A long gap means the page was in the background: carry on from where it was.
      advance(now, Math.min(Math.max(now - last, 0), 500) / 1000);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    const unwatch = watch(box.current, (onScreen) => {
      cancelAnimationFrame(frame);
      if (!onScreen) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });
    return () => {
      unwatch();
      cancelAnimationFrame(frame);
    };
  }, [moves, paused]);

  return (
    <div ref={box} className="relative rounded-xl border border-black/10 shadow-sm">
      {children}
      {moves ? (
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? "Play this animation" : "Pause this animation"}
          className="group absolute inset-0 cursor-pointer rounded-xl print:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="var(--ink)"
            className={`absolute top-1.5 right-1.5 size-6 rounded-full border border-black/15 bg-white transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${paused ? "" : "opacity-0"}`}
          >
            <path d={paused ? "M9.5 7.5v9l7-4.5z" : "M8.5 8h2.4v8H8.5zM13.1 8h2.4v8h-2.4z"} />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
