"use client";

import { type ReactNode, type Ref, useRef } from "react";
import { Loop } from "./loop";
import { MAZE_WALLS, middleOf, newRun } from "./pongation";
import side from "./side-figures.json";
import route from "./tube-route.json";

/*
  The figures in Projects, drawn from real results in the page's own colors. All
  of them are drawn finished in the same 320 by 200 box, and Loop plays them from
  their start. LeetCode Anki's is in practice.tsx.

  tube-route.json holds the route CovTSP's demo shows (web/sample.json in that
  repo), projected to the box. side-figures.json holds a Pongation maze and the
  0h h1 solver's moves on one board, both from their own code.
*/

const WAITING = "#dedede"; // what hasn't been reached, solved or filled in yet
export const fades = { opacity: "var(--shown, 1)" };

export const dotsAt = (points: (readonly number[])[]) => points.map(([x, y]) => `M${x} ${y}h0`).join("");

export function Picture({ label, ref, children }: { label: string; ref?: Ref<SVGSVGElement>; children: ReactNode }) {
  return (
    <svg
      ref={ref}
      viewBox="0 0 320 200"
      role="img"
      aria-label={label}
      className="block w-full"
      fontSize="12"
      fill="var(--muted)"
    >
      {children}
    </svg>
  );
}

function Dot({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) {
  return <circle cx={cx} cy={cy} r={r} fill={fill} stroke="#fff" strokeWidth="1.5" />;
}

// A number in the bottom right corner, over what it counts.
function Readout({
  y,
  value,
  unit,
  valueRef,
  unitRef,
}: {
  y: number;
  value: string;
  unit: string;
  valueRef: Ref<SVGTextElement>;
  unitRef: Ref<SVGTextElement>;
}) {
  return (
    <g textAnchor="end" style={fades}>
      <text ref={valueRef} x="306" y={y} fill="var(--ink)" fontSize="17" fontWeight="600">
        {value}
      </text>
      <text ref={unitRef} x="306" y={y + 15}>
        {unit}
      </text>
    </g>
  );
}

// GPU CrocSort's best verified run at each size on one H100 (gpu-research README).
const SORT_RUNS = [
  { gb: 72, seconds: 27.2, size: "72 GB", time: "in 27 seconds" },
  { gb: 216, seconds: 62.3, size: "216 GB", time: "in 62 seconds" },
  { gb: 360, seconds: 97.0, size: "360 GB", time: "in 97 seconds" },
  { gb: 720, seconds: 219.1, size: "720 GB", time: "in 3.7 minutes" },
  { gb: 1080, seconds: 302.8, size: "1.08 TB", time: "in 5 minutes" },
];
const WHOLE_SORT = SORT_RUNS[SORT_RUNS.length - 1];
// Past this size DuckDB, Polars and DataFusion run out of memory on the same machine.
const OTHERS_FAIL_GB = 200;

const BASELINE = 168;
const x = (gb: number) => 16 + (gb / 1080) * 282;
const y = (seconds: number) => BASELINE - (seconds / 302.8) * 146;
const SORT_POINTS = SORT_RUNS.map((run) => [x(run.gb), y(run.seconds)]);

// The line after `done` runs, where 1.5 is halfway from the second to the third.
function sortLine(done: number) {
  const reached = Math.floor(done);
  const points = SORT_POINTS.slice(0, reached);
  const [from, to] = [SORT_POINTS[reached - 1], SORT_POINTS[reached]];
  if (from && to) points.push(from.map((value, i) => value + (to[i] - value) * (done - reached)));
  return `M${points.map((point) => point.join(" ")).join("L")}`;
}

// Caption until Jan 1 2027: "Sort time by input size, on one H100"
export function SortFigure() {
  const line = useRef<SVGPathElement>(null);
  const size = useRef<SVGTextElement>(null);
  const time = useRef<SVGTextElement>(null);
  const dots = useRef<SVGGElement>(null);
  const draw = (moment: number) => {
    // It stops for a moment at each run, so its time can be read.
    const leg = moment * (SORT_RUNS.length - 1);
    const done = moment === 1 ? SORT_RUNS.length : 1 + Math.floor(leg) + Math.min(((leg % 1) * 5) / 3, 1);
    const reached = Math.floor(done);
    line.current?.setAttribute("d", sortLine(done));
    if (size.current) size.current.textContent = SORT_RUNS[reached - 1].size;
    if (time.current) time.current.textContent = SORT_RUNS[reached - 1].time;
    [...(dots.current?.children ?? [])].forEach((dot, i) => dot.setAttribute("opacity", i < reached ? "1" : "0"));
  };

  return (
    <Loop seconds={5} draw={draw}>
      <Picture label="Line chart: GPU CrocSort takes 27 seconds for 72 GB and 5 minutes for 1.08 TB, growing steadily. DuckDB and Polars run out of memory past about 200 GB.">
        <path d={`M${x(0)} ${BASELINE}H${x(1080)}`} stroke="#d4d4d4" />
        <text x={x(0)} y={BASELINE + 18}>
          0
        </text>
        <text x={x(500)} y={BASELINE + 18} textAnchor="middle">
          500 GB
        </text>
        <text x={x(1000)} y={BASELINE + 18} textAnchor="middle">
          1 TB
        </text>

        <path d={`M${x(OTHERS_FAIL_GB)} 18V${BASELINE}`} stroke="var(--muted)" strokeWidth="1.2" strokeDasharray="5 3" />
        <text x={x(OTHERS_FAIL_GB) + 8} y="28">
          DuckDB and Polars
        </text>
        <text x={x(OTHERS_FAIL_GB) + 8} y="42">
          run out of memory
        </text>

        <g fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={sortLine(SORT_RUNS.length)} stroke={WAITING} />
          <path ref={line} d={sortLine(SORT_RUNS.length)} stroke="var(--crimson)" style={fades} />
        </g>
        <g ref={dots} style={fades}>
          {SORT_POINTS.map(([cx, cy], i) => (
            <Dot key={cx} cx={cx} cy={cy} r={i < SORT_RUNS.length - 1 ? 3.6 : 5} fill="var(--crimson)" />
          ))}
        </g>
        <Readout y={134} value={WHOLE_SORT.size} unit={WHOLE_SORT.time} valueRef={size} unitRef={time} />
      </Picture>
    </Loop>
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

// Captions until Jan 1 2027: "All 272 stations in 16h45m, from Upminster to Richmond",
// then "A 16h45m route through all 272 Tube stations"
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
    <Loop seconds={8} draw={draw}>
      <Picture
        label={`Map of London: the route starts in ${route.from} at ${clock(FIRST_MINUTE)}, passes through every Underground station, and ends in ${route.to} at ${clock(LAST_MINUTE)}.`}
      >
        <path d={WHOLE_ROUTE.stations} stroke={WAITING} strokeWidth="3" strokeLinecap="round" />
        <g fill="none" stroke="var(--crimson)" strokeLinecap="round" strokeLinejoin="round" style={fades}>
          <path ref={line} d={WHOLE_ROUTE.line} strokeWidth="1.4" />
          <path ref={stations} d={WHOLE_ROUTE.stations} strokeWidth="3" />
        </g>
        <text x="306" y={stops[0][1] + 23} textAnchor="end">
          {route.from}
        </text>
        <text x={WHOLE_ROUTE.x} y={Number(WHOLE_ROUTE.y) + 17} textAnchor="middle">
          {route.to}
        </text>
        <Dot cx={stops[0][0]} cy={stops[0][1]} r={4.5} fill="var(--ink)" />
        <circle
          ref={train}
          cx={WHOLE_ROUTE.x}
          cy={WHOLE_ROUTE.y}
          r="4.5"
          fill="var(--ink)"
          stroke="#fff"
          strokeWidth="1.5"
          style={fades}
        />
        <Readout
          y={171}
          value={clock(LAST_MINUTE)}
          unit={`${WHOLE_ROUTE.count} stations`}
          valueRef={time}
          unitRef={count}
        />
      </Picture>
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
    const spots = new Set(current.balls.map((ball) => middleOf(ball).join(" ")));
    balls.current?.setAttribute("d", [...spots].map((spot) => `M${spot}h0`).join(""));
  };

  return (
    <Loop seconds={MAZE_STEPS / 40} draw={draw}>
      <Picture label="A maze full of small balls, which spread out from its top left corner. One has just got out at the bottom right.">
        <g transform="scale(0.5)">
          <path ref={balls} d={LAST_BALLS} stroke="var(--crimson)" strokeWidth="5" strokeLinecap="round" style={fades} />
          <path d={MAZE_WALLS} fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="square" />
          <circle ref={first} cx={FIRST_OUT[0]} cy={FIRST_OUT[1]} r="7" fill="var(--ink)" style={fades} />
        </g>
      </Picture>
    </Loop>
  );
}

// The 0h h1 solver on one board. It goes through the rows and columns (r0, c0 and
// so on) and fills in each tile that has to be one color: where it is in the line,
// then 1 or 2 for its color.
const { board: BOARD } = side.puzzle;
const TILE_FILL: Record<string, string> = { "0": "#e8e8e8", "1": "var(--crimson)", "2": "var(--ink)" };
const TILE = 18.6;
const TILE_STEP = 21.6;
const BOARD_SIZE = (BOARD.length - 1) * TILE_STEP + TILE;
const LOOK_SECONDS = 0.07;
const FIND_SECONDS = 0.1;

const looks: { across: boolean; line: number; start: number }[] = [];
const found: { row: number; column: number; tile: string; start: number }[] = [];
let solvedAt = 0;
for (const look of side.puzzle.looks.split(" ")) {
  const across = look[0] === "r";
  const line = Number(look[1]);
  looks.push({ across, line, start: solvedAt });
  solvedAt += LOOK_SECONDS;
  for (const [place, tile] of look.slice(2).match(/../g) ?? []) {
    const [row, column] = across ? [line, Number(place)] : [Number(place), line];
    found.push({ row, column, tile, start: solvedAt });
    solvedAt += FIND_SECONDS;
  }
}

function Tile({ row, column, tile }: { row: number; column: number; tile: string }) {
  return (
    <rect x={column * TILE_STEP} y={row * TILE_STEP} width={TILE} height={TILE} rx="3.5" fill={TILE_FILL[tile]} />
  );
}

export function PuzzleFigure() {
  const answer = useRef<SVGGElement>(null);
  const line = useRef<SVGRectElement>(null);
  const count = useRef<SVGTextElement>(null);
  const draw = (moment: number) => {
    const now = moment * solvedAt;
    const filledIn = moment === 1 ? found.length : found.filter(({ start }) => start <= now).length;
    [...(answer.current?.children ?? [])].forEach((tile, i) => tile.setAttribute("opacity", i < filledIn ? "1" : "0"));
    if (count.current) count.current.textContent = String(filledIn);
    const look = looks.findLast(({ start }) => start <= now) ?? looks[0];
    const [long, short] = [BOARD_SIZE + 3, TILE + 3];
    const offset = look.line * TILE_STEP - 1.5;
    line.current?.setAttribute("x", String(look.across ? -1.5 : offset));
    line.current?.setAttribute("y", String(look.across ? offset : -1.5));
    line.current?.setAttribute("width", String(look.across ? long : short));
    line.current?.setAttribute("height", String(look.across ? short : long));
    line.current?.setAttribute("visibility", moment === 1 ? "hidden" : "visible");
  };

  return (
    <Loop seconds={solvedAt} draw={draw}>
      <Picture
        label={`An ${BOARD.length} by ${BOARD.length} puzzle of red and black tiles, solved one row or column at a time: ${found.length} tiles filled in, no guesses.`}
      >
        <g transform={`translate(${(200 - BOARD_SIZE) / 2} ${(200 - BOARD_SIZE) / 2})`}>
          {BOARD.map((row, r) => [...row].map((tile, c) => <Tile key={`${r}${c}`} row={r} column={c} tile={tile} />))}
          <g ref={answer} style={fades}>
            {found.map(({ row, column, tile }) => (
              <Tile key={`${row}${column}`} row={row} column={column} tile={tile} />
            ))}
          </g>
          {BOARD.map((row, r) =>
            [...row].map((tile, c) =>
              tile === "0" ? null : (
                <circle key={`${r}${c}`} cx={c * TILE_STEP + TILE / 2} cy={r * TILE_STEP + TILE / 2} r="2.2" fill="#fff" />
              ),
            ),
          )}
          <rect ref={line} rx="5" fill="none" stroke="var(--crimson)" strokeWidth="1.6" visibility="hidden" />
        </g>
        <g textAnchor="middle">
          <text ref={count} x="252" y="82" fill="var(--ink)" fontSize="32" fontWeight="600" style={fades}>
            {found.length}
          </text>
          <text x="252" y="98">
            tiles filled in
          </text>
          <text x="252" y="143" fill="var(--ink)" fontSize="32" fontWeight="600">
            0
          </text>
          <text x="252" y="159">
            guesses
          </text>
        </g>
      </Picture>
    </Loop>
  );
}
