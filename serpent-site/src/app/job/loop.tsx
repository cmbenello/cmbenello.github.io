"use client";

import { type ReactNode, useEffect, useEffectEvent, useId, useRef, useSyncExternalStore } from "react";

/*
  The box every figure sits in, all the same size. They play like GIFs that take
  turns: one moves while the others rest on their finished picture, then the next
  one down the page goes, around and around. Only the ones on screen get a turn. A
  click on the one that's moving pauses them all, and a click on any other plays
  that one right away.

  The figure inside is the finished picture, and stays that way without JavaScript,
  on paper, and for anyone who asks their device for less motion.

  `draw` repaints it for a moment between 0 (the start) and 1 (finished). Anything
  that should fade out before it starts over takes its opacity from --shown.
*/

// All in seconds.
const FADE = 0.4;
const BETWEEN = 0.7; // from the end of one figure to the start of the next
const ALONE = 3; // the same with only one on screen, so its finished picture can be read

const ON_SCREEN = 0.6; // how much of a figure has to be in view for it to get a turn

type Player = { id: string; seconds: number; onScreen: boolean; paint: (time: number) => void };

const players: Player[] = []; // in page order
const stage = {
  current: null as Player | null,
  time: 0, // into its turn, and below zero until it starts
  paused: false,
  frame: 0,
  last: 0,
};

const watchers = new Set<() => void>();
const watchStage = (onChange: () => void) => {
  watchers.add(onChange);
  return () => watchers.delete(onChange);
};
const announce = () => watchers.forEach((notify) => notify());

const isMoving = () => stage.time > -FADE;
const stateOf = (id: string) => {
  if (stage.current?.id !== id || !isMoving()) return "waiting";
  return stage.paused ? "paused" : "playing";
};

function startTurn(player: Player | null, wait: number) {
  stage.current?.paint(stage.current.seconds);
  stage.current = player;
  stage.time = -FADE - wait;
  announce();
}

function nextTurn() {
  const after = stage.current ? players.indexOf(stage.current) + 1 : 0;
  const next = [...players.slice(after), ...players.slice(0, after)].find((player) => player.onScreen) ?? null;
  startTurn(next, next === stage.current ? ALONE : BETWEEN);
}

function tick(now: number) {
  stage.frame = requestAnimationFrame(tick);
  const waited = !isMoving();
  // A long gap means the page was busy or in the background: carry on from where it was.
  stage.time += Math.min(Math.max(now - stage.last, 0), 100) / 1000;
  stage.last = now;
  if (!stage.current?.onScreen || stage.time >= stage.current.seconds) nextTurn();
  else if (isMoving()) {
    stage.current.paint(stage.time);
    if (waited) announce();
  }
}

// The clock only runs while there's something to play.
function updateClock() {
  cancelAnimationFrame(stage.frame);
  if (stage.paused || !players.some((player) => player.onScreen)) return;
  stage.last = performance.now();
  stage.frame = requestAnimationFrame(tick);
}

function press(id: string) {
  if (stateOf(id) === "waiting") {
    stage.paused = false;
    startTurn(players.find((player) => player.id === id) ?? null, 0);
  } else {
    stage.paused = !stage.paused;
    announce();
  }
  updateClock();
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
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const moves = useSyncExternalStore(watchMotion, motionIsFine, () => false);
  const state = useSyncExternalStore(watchStage, () => stateOf(id), () => "waiting");

  const paint = useEffectEvent((time: number) => {
    draw(time < 0 ? 1 : Math.min(time / seconds, 1));
    box.current?.style.setProperty("--shown", String(time < 0 ? Math.min(-time / FADE, 1) : 1));
  });

  useEffect(() => {
    if (!moves || !box.current) return;
    const player: Player = { id, seconds, onScreen: false, paint: (time) => paint(time) };
    const finish = () => paint(seconds);
    const observer = new IntersectionObserver(
      ([entry]) => {
        player.onScreen = entry.intersectionRatio > ON_SCREEN - 0.01;
        updateClock();
      },
      { threshold: ON_SCREEN },
    );
    players.push(player);
    observer.observe(box.current);
    window.addEventListener("beforeprint", finish);
    return () => {
      players.splice(players.indexOf(player), 1);
      observer.disconnect();
      window.removeEventListener("beforeprint", finish);
      finish();
      updateClock();
    };
  }, [id, moves, seconds]);

  return (
    <div ref={box} className="relative rounded-xl border border-black/10 shadow-sm">
      {children}
      {moves ? (
        <button
          type="button"
          onClick={() => press(id)}
          aria-label={state === "playing" ? "Pause the animations" : "Play this animation"}
          className="group absolute inset-0 cursor-pointer rounded-xl print:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="var(--ink)"
            className={`absolute top-1.5 right-1.5 size-6 rounded-full border border-black/15 bg-white transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${state === "paused" ? "" : "opacity-0"}`}
          >
            <path d={state === "playing" ? "M8.5 8h2.4v8H8.5zM13.1 8h2.4v8h-2.4z" : "M9.5 7.5v9l7-4.5z"} />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
