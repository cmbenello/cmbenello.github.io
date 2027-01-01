"use client";

import { type ReactNode, useRef } from "react";
import { Loop } from "./loop";
import { MAZE_WALLS, newRun, onFigure } from "./pongation";
import side from "./side-figures.json";
import route from "./tube-route.json";

/*
  The figures in Projects, drawn from real results in the page's own colors. Each
  one is drawn finished, and Loop plays it from its start.

  tube-route.json holds the route CovTSP's demo shows (web/sample.json in that
  repo), projected to its figure's size. side-figures.json holds LeetCode Anki's
  map of solved problems, read off a screenshot of it, and a Pongation maze and
  the 0h h1 solver's moves on one board, both from their own code.
*/

const WAITING = "#dedede"; // what hasn't been reached, solved or filled in yet
const fades = { opacity: "var(--shown, 1)" };

const dotsAt = (points: (readonly number[])[]) => points.map(([x, y]) => `M${x} ${y}h0`).join("");

function Figure({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure>
      {children}
      <figcaption className="mt-1.5 text-[13px] leading-snug text-(--muted) italic">{caption}</figcaption>
    </figure>
  );
}

function Dot({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return <circle cx={cx} cy={cy} r={r} fill={fill} stroke="#fff" strokeWidth="1.5" />;
}

// GPU CrocSort's best verified run at each size on one H100 (gpu-research README).
const SORT_RUNS = [
  { gb: 72, seconds: 27.2, label: "72 GB in 27 s" },
  { gb: 216, seconds: 62.3, label: "216 GB in 62 s" },
  { gb: 360, seconds: 97.0, label: "360 GB in 97 s" },
  { gb: 720, seconds: 219.1, label: "720 GB in 3.7 min" },
  { gb: 1080, seconds: 302.8, label: "1.08 TB in 5 min" },
];
// Past this size DuckDB, Polars and DataFusion run out of memory on the same machine.
const OTHERS_FAIL_GB = 200;

const WIDTH = 220;
const HEIGHT = 130;
const BASELINE = 110;
const x = (gb: number) => 5 + (gb / 1080) * 208;
const y = (seconds: number) => BASELINE - (seconds / 302.8) * 98;
const SORT_POINTS = SORT_RUNS.map((run) => [x(run.gb), y(run.seconds)]);

// The line after `done` runs, where 1.5 is halfway from the second to the third.
function sortLine(done: number) {
  const reached = Math.floor(done);
  const points = SORT_POINTS.slice(0, reached);
  const [from, to] = [SORT_POINTS[reached - 1], SORT_POINTS[reached]];
  if (from && to) points.push(from.map((value, i) => value + (to[i] - value) * (done - reached)));
  return `M${points.map((point) => point.join(" ")).join("L")}`;
}

export function SortFigure() {
  const line = useRef<SVGPathElement>(null);
  const label = useRef<SVGTextElement>(null);
  const dots = useRef<SVGGElement>(null);
  const draw = (moment: number) => {
    // It stops for a moment at each run, so its label can be read.
    const leg = moment * (SORT_RUNS.length - 1);
    const done = moment === 1 ? SORT_RUNS.length : 1 + Math.floor(leg) + Math.min(((leg % 1) * 5) / 3, 1);
    const reached = Math.floor(done);
    line.current?.setAttribute("d", sortLine(done));
    if (label.current) label.current.textContent = SORT_RUNS[reached - 1].label;
    [...(dots.current?.children ?? [])].forEach((dot, i) => dot.setAttribute("opacity", i < reached ? "1" : "0"));
  };

  return (
    <Figure caption="Sort time by input size, on one H100">
      <Loop seconds={5} rest={6} draw={draw}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Line chart: GPU CrocSort takes 27 seconds for 72 GB and 5 minutes for 1.08 TB, growing steadily. DuckDB and Polars run out of memory past about 200 GB."
          className="block w-full"
          fontSize="10.5"
          fill="var(--muted)"
        >
          <path d={`M${x(0)} ${BASELINE}H${x(1080)}`} stroke="#d4d4d4" />
          <text x={x(0)} y={HEIGHT - 7}>
            0
          </text>
          <text x={x(500)} y={HEIGHT - 7} textAnchor="middle">
            500 GB
          </text>
          <text x={x(1000)} y={HEIGHT - 7} textAnchor="middle">
            1 TB
          </text>

          <path
            d={`M${x(OTHERS_FAIL_GB)} 4V${BASELINE}`}
            stroke="var(--muted)"
            strokeWidth="1.2"
            strokeDasharray="5 3"
          />
          <text x={x(OTHERS_FAIL_GB) + 6} y="13">
            DuckDB and Polars
          </text>
          <text x={x(OTHERS_FAIL_GB) + 6} y="26">
            run out of memory
          </text>

          <g fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={sortLine(SORT_RUNS.length)} stroke={WAITING} />
            <path ref={line} d={sortLine(SORT_RUNS.length)} stroke="var(--crimson)" style={fades} />
          </g>
          <g ref={dots} style={fades}>
            {SORT_POINTS.map(([cx, cy], i) => (
              <Dot key={cx} cx={cx} cy={cy} r={i < SORT_RUNS.length - 1 ? 3 : 4.5} fill="var(--crimson)" />
            ))}
          </g>
          <text ref={label} x={x(1080)} y="68" textAnchor="end" fill="var(--ink)" fontWeight="600" style={fades}>
            {SORT_RUNS[SORT_RUNS.length - 1].label}
          </text>
        </svg>
      </Loop>
    </Figure>
  );
}

// Each stop is [x, y, minute it arrives, minute it leaves, stations reached so far].
const { stops } = route;
const FIRST_MINUTE = stops[0][3];
const LAST_MINUTE = stops[stops.length - 1][2];
const clock = (minute: number) =>
  [minute / 60, minute % 60].map((part) => String(Math.floor(part)).padStart(2, "0")).join(":");

function routeAt(minute: number) {
  const next = stops.findIndex((stop) => stop[2] > minute);
  const passed = next === -1 ? stops : stops.slice(0, next);
  const last = passed[passed.length - 1];
  let [x, y] = last;
  if (next !== -1 && minute > last[3]) {
    const part = (minute - last[3]) / (stops[next][2] - last[3]);
    x += (stops[next][0] - x) * part;
    y += (stops[next][1] - y) * part;
  }
  return {
    line: `M${passed.map(([x, y]) => `${x} ${y}`).join("L")}L${x.toFixed(1)} ${y.toFixed(1)}`,
    stations: dotsAt(passed.filter((stop, i) => i === 0 || stop[4] > passed[i - 1][4])),
    count: last[4],
    x: x.toFixed(1),
    y: y.toFixed(1),
  };
}
const WHOLE_ROUTE = routeAt(LAST_MINUTE);

export function RouteFigure() {
  const line = useRef<SVGPathElement>(null);
  const stations = useRef<SVGPathElement>(null);
  const train = useRef<SVGCircleElement>(null);
  const time = useRef<SVGTextElement>(null);
  const count = useRef<SVGTextElement>(null);
  const draw = (moment: number) => {
    const minute = FIRST_MINUTE + moment * (LAST_MINUTE - FIRST_MINUTE);
    const at = routeAt(minute);
    line.current?.setAttribute("d", at.line);
    stations.current?.setAttribute("d", at.stations);
    train.current?.setAttribute("cx", at.x);
    train.current?.setAttribute("cy", at.y);
    if (time.current) time.current.textContent = clock(minute);
    if (count.current) count.current.textContent = `${at.count} stations`;
  };

  return (
    <Figure caption={`All ${WHOLE_ROUTE.count} stations in 16h45m, from ${route.from} to ${route.to}`}>
      <Loop seconds={14} rest={5} draw={draw}>
        <svg
          viewBox={`0 0 ${route.width} ${route.height}`}
          role="img"
          aria-label={`Map of London: the route starts in ${route.from} at ${clock(FIRST_MINUTE)}, passes through every Underground station, and ends in ${route.to} at ${clock(LAST_MINUTE)}.`}
          className="block w-full"
          fontSize="10.5"
          fill="var(--muted)"
        >
          <path d={WHOLE_ROUTE.stations} stroke={WAITING} strokeWidth="2.4" strokeLinecap="round" />
          <g fill="none" stroke="var(--crimson)" strokeLinecap="round" strokeLinejoin="round" style={fades}>
            <path ref={line} d={WHOLE_ROUTE.line} strokeWidth="1.2" />
            <path ref={stations} d={WHOLE_ROUTE.stations} strokeWidth="2.4" />
          </g>
          <Dot cx={stops[0][0]} cy={stops[0][1]} r={4} fill="var(--ink)" />
          <circle
            ref={train}
            cx={WHOLE_ROUTE.x}
            cy={WHOLE_ROUTE.y}
            r="4"
            fill="var(--ink)"
            stroke="#fff"
            strokeWidth="1.5"
            style={fades}
          />
          <g textAnchor="end" style={fades}>
            <text ref={time} x="214" y="109" fill="var(--ink)" fontSize="12.5" fontWeight="600">
              {clock(LAST_MINUTE)}
            </text>
            <text ref={count} x="214" y="122">
              {WHOLE_ROUTE.count} stations
            </text>
          </g>
        </svg>
      </Loop>
    </Figure>
  );
}

// The side projects' figures share one shape, so they line up in a row.
function SideFigure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 480 320" role="img" aria-label={label} className="block w-full">
      {children}
    </svg>
  );
}

// LeetCode Anki's map of solved problems: a dot each, with harder ones further out.
const { dots: PROBLEMS } = side.topicMap;

export function TopicMapFigure() {
  const solved = useRef<SVGPathElement>(null);
  const count = useRef<SVGTextElement>(null);
  const draw = (moment: number) => {
    const done = Math.round(moment * PROBLEMS.length);
    solved.current?.setAttribute("d", dotsAt(PROBLEMS.slice(0, done)));
    if (count.current) count.current.textContent = String(done);
  };

  return (
    <Loop seconds={6} rest={5} draw={draw}>
      <SideFigure
        label={`A ring of ${PROBLEMS.length} dots, one for each LeetCode problem solved, grouped by topic.`}
      >
        <g strokeWidth="5" strokeLinecap="round">
          <path d={dotsAt(PROBLEMS)} stroke={WAITING} />
          <path ref={solved} d={dotsAt(PROBLEMS)} stroke="var(--crimson)" style={fades} />
        </g>
        <text ref={count} x="240" y="168" textAnchor="middle" fontSize="54" fontWeight="600" fill="var(--ink)" style={fades}>
          {PROBLEMS.length}
        </text>
        <text x="240" y="198" textAnchor="middle" fontSize="23" fill="var(--muted)">
          solved
        </text>
      </SideFigure>
    </Loop>
  );
}

// A Pongation run, up to the moment the first ball gets out.
const { steps: MAZE_STEPS, balls: LAST_BALLS, first: FIRST_OUT } = side.maze;

export function MazeFigure() {
  const balls = useRef<SVGPathElement>(null);
  const first = useRef<SVGCircleElement>(null);
  const run = useRef<(ReturnType<typeof newRun> & { stepsDone: number }) | null>(null);
  const draw = (moment: number) => {
    first.current?.setAttribute("visibility", moment === 1 ? "visible" : "hidden");
    if (moment === 1) {
      balls.current?.setAttribute("d", LAST_BALLS);
      return;
    }
    const target = Math.floor(moment * MAZE_STEPS);
    let current = run.current;
    if (!current || target < current.stepsDone) current = run.current = { ...newRun(), stepsDone: 0 };
    else if (target === current.stepsDone) return;
    while (current.stepsDone < target) {
      current.step();
      current.stepsDone++;
    }
    // Many balls share a spot, so draw each spot once.
    const spots = new Set(current.balls.map((ball) => onFigure(ball.x, ball.y).join(" ")));
    balls.current?.setAttribute("d", [...spots].map((spot) => `M${spot}h0`).join(""));
  };

  return (
    <Loop seconds={MAZE_STEPS / 36} rest={4} draw={draw}>
      <SideFigure label="A maze full of small balls, which spread out from its top left corner. One has just got out at the bottom right.">
        <path ref={balls} d={LAST_BALLS} stroke="var(--crimson)" strokeWidth="5" strokeLinecap="round" style={fades} />
        <path d={MAZE_WALLS} fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="square" />
        <circle ref={first} cx={FIRST_OUT[0]} cy={FIRST_OUT[1]} r="7" fill="var(--ink)" style={fades} />
      </SideFigure>
    </Loop>
  );
}

// A board from the 0h h1 bot's webscraper.py, and its solver filling it in.
const { board: BOARD } = side.puzzle;
const MOVES = side.puzzle.moves.split(" "); // row, column, and the tile it puts there (0 clears it)
const TILE_FILL: Record<string, string> = { "0": "#e8e8e8", "1": "var(--crimson)", "2": "var(--ink)" };

function tilesAfter(moves: number) {
  const tiles = BOARD.map((row) => [...row]);
  for (const [row, column, tile] of MOVES.slice(0, moves)) tiles[Number(row)][Number(column)] = tile;
  return tiles.flat();
}

function Board({ x: left, tiles }: { x: number; tiles: string[] }) {
  return (
    <g transform={`translate(${left} 52)`}>
      {tiles.map((tile, i) => (
        <rect
          key={i}
          x={(i % 6) * 37}
          y={Math.floor(i / 6) * 37}
          width="32"
          height="32"
          rx="5"
          fill={TILE_FILL[tile]}
        />
      ))}
    </g>
  );
}

export function PuzzleFigure() {
  const answer = useRef<SVGGElement>(null);
  const draw = (moment: number) => {
    const tiles = tilesAfter(Math.round(moment * MOVES.length));
    answer.current?.querySelectorAll("rect").forEach((rect, i) => rect.setAttribute("fill", TILE_FILL[tiles[i]]));
  };

  return (
    <Loop seconds={MOVES.length / 20} rest={5} draw={draw}>
      <SideFigure label="A six by six puzzle with ten of its tiles colored red or black, then the same puzzle solved.">
        <Board x={0} tiles={tilesAfter(0)} />
        <path
          d="M229 160h22m-8-8l8 8l-8 8"
          fill="none"
          stroke="var(--muted)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Board x={263} tiles={tilesAfter(0)} />
        <g ref={answer} style={fades}>
          <Board x={263} tiles={tilesAfter(MOVES.length)} />
        </g>
      </SideFigure>
    </Loop>
  );
}
