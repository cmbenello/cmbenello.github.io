"use client";

import { type ReactNode, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

/*
  Plays a figure like a GIF: it moves, rests on the finished picture, then starts
  over. The figure inside is the finished picture, and stays that way without
  JavaScript, on paper, and for anyone who asks their device for less motion.

  `draw` repaints it for a moment between 0 (the start) and 1 (finished). It only
  plays while it's on screen, and a click pauses it. Anything that should fade out
  before it starts over takes its opacity from --shown.
*/

const FADE = 0.4; // seconds
const FIRST_REST = 1.2; // seconds on the finished picture before it first moves

const LESS_MOTION = "(prefers-reduced-motion: reduce)";
const watchMotion = (onChange: () => void) => {
  const query = window.matchMedia(LESS_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const motionIsFine = () => !window.matchMedia(LESS_MOTION).matches;

export function Loop({
  seconds,
  rest,
  draw,
  children,
}: {
  seconds: number;
  rest: number;
  draw: (moment: number) => void;
  children: ReactNode;
}) {
  const length = seconds + rest + FADE;
  const box = useRef<HTMLDivElement>(null);
  const clock = useRef(seconds + rest - FIRST_REST);
  const [paused, setPaused] = useState(false);
  const moves = useSyncExternalStore(watchMotion, motionIsFine, () => false);

  const paint = useEffectEvent((time: number) => {
    draw(Math.min(time / seconds, 1));
    box.current?.style.setProperty("--shown", String(Math.min((length - time) / FADE, 1)));
  });
  const advance = useEffectEvent((elapsed: number) => {
    clock.current = (clock.current + elapsed) % length;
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
      // A long gap means the page was busy or in the background: carry on from where it was.
      advance(Math.min(Math.max(now - last, 0), 100) / 1000);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(frame);
        if (!entry.isIntersecting) return;
        last = performance.now();
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    observer.observe(box.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [moves, paused]);

  return (
    <div ref={box} className="relative">
      {children}
      {moves ? (
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? "Play this animation" : "Pause this animation"}
          className="group absolute inset-0 cursor-pointer print:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="var(--ink)"
            className={`absolute top-0 right-0 size-6 rounded-full border border-black/15 bg-white transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${paused ? "" : "opacity-0"}`}
          >
            <path d={paused ? "M9.5 7.5v9l7-4.5z" : "M8.5 8h2.4v8H8.5zM13.1 8h2.4v8h-2.4z"} />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
