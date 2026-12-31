import type { ReactNode } from "react";
import side from "./side-figures.json";
import route from "./tube-route.json";

/*
  The figures in Projects, drawn from real results in the page's own colors.
  tube-route.json holds the route CovTSP's demo shows (web/sample.json in that
  repo), projected to its figure's size. side-figures.json holds LeetCode Anki's
  map of solved problems and one moment of a Pongation run, from its own code.
*/

// GPU CrocSort's best verified run at each size on one H100 (gpu-research README).
const SORT_RUNS = [
  { gb: 72, seconds: 27.2 },
  { gb: 216, seconds: 62.3 },
  { gb: 360, seconds: 97.0 },
  { gb: 720, seconds: 219.1 },
  { gb: 1080, seconds: 302.8 },
];
// Past this size DuckDB, Polars and DataFusion run out of memory on the same machine.
const OTHERS_FAIL_GB = 200;

const WIDTH = 220;
const HEIGHT = 130;
const BASELINE = 110;
const x = (gb: number) => 5 + (gb / 1080) * 208;
const y = (seconds: number) => BASELINE - (seconds / 302.8) * 98;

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

export function SortFigure() {
  const last = SORT_RUNS[SORT_RUNS.length - 1];
  return (
    <Figure caption="Sort time by input size, on one H100">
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

        <path
          d={`M${SORT_RUNS.map((run) => `${x(run.gb)} ${y(run.seconds)}`).join("L")}`}
          fill="none"
          stroke="var(--crimson)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {SORT_RUNS.slice(0, -1).map((run) => (
          <Dot key={run.gb} cx={x(run.gb)} cy={y(run.seconds)} r={3} fill="var(--crimson)" />
        ))}
        <Dot cx={x(last.gb)} cy={y(last.seconds)} r={4.5} fill="var(--crimson)" />
        <text x={x(1080)} y="68" textAnchor="end" fill="var(--ink)" fontWeight="600">
          1.08 TB in 5 min
        </text>
      </svg>
    </Figure>
  );
}

export function RouteFigure() {
  const { start, end } = route;
  return (
    <Figure caption={`All 272 stations in 16h45m, from ${start.name} to ${end.name}`}>
      <svg
        viewBox={`0 0 ${route.width} ${route.height}`}
        role="img"
        aria-label={`Map of London: the route starts in ${start.name} at ${start.time}, passes through every Underground station, and ends in ${end.name} at ${end.time}.`}
        className="block w-full"
      >
        <path
          d={route.route}
          fill="none"
          stroke="var(--crimson)"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d={route.stations} stroke="var(--crimson)" strokeWidth="2.4" strokeLinecap="round" />
        <Dot cx={start.x} cy={start.y} r={4} fill="var(--ink)" />
        <Dot cx={end.x} cy={end.y} r={4} fill="var(--ink)" />
      </svg>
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
export function TopicMapFigure() {
  const { solved, dots } = side.topicMap;
  return (
    <SideFigure label={`A ring of ${solved} dots, one for each LeetCode problem solved, grouped by topic.`}>
      <path d={dots} stroke="var(--crimson)" strokeWidth="5" strokeLinecap="round" />
      <text x="240" y="168" textAnchor="middle" fontSize="54" fontWeight="600" fill="var(--ink)">
        {solved}
      </text>
      <text x="240" y="198" textAnchor="middle" fontSize="23" fill="var(--muted)">
        solved
      </text>
    </SideFigure>
  );
}

// Pongation partway through a run: its maze, and where the balls are.
export function MazeFigure() {
  const { walls, balls } = side.maze;
  return (
    <SideFigure label="A maze filling with small balls, which spread out from its top left corner.">
      <path d={balls} stroke="var(--crimson)" strokeWidth="3" strokeLinecap="round" />
      <path d={walls} fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="square" />
    </SideFigure>
  );
}

// The board in the 0h h1 bot's webscraper.py, and the answer its solver finds.
const PUZZLE = ["000001", "001000", "202020", "000100", "202000", "020200"];
const ANSWER = ["122121", "211212", "212121", "121122", "212211", "121212"];
const TILE_FILL: Record<string, string> = { "0": "#e8e8e8", "1": "var(--crimson)", "2": "var(--ink)" };

function Board({ x: left, tiles }: { x: number; tiles: string[] }) {
  return (
    <g transform={`translate(${left} 52)`}>
      {tiles.flatMap((row, r) =>
        [...row].map((tile, c) => (
          <rect key={`${r}-${c}`} x={c * 37} y={r * 37} width="32" height="32" rx="5" fill={TILE_FILL[tile]} />
        )),
      )}
    </g>
  );
}

export function PuzzleFigure() {
  return (
    <SideFigure label="A six by six puzzle with ten of its tiles colored red or black, then the same puzzle solved.">
      <Board x={0} tiles={PUZZLE} />
      <path
        d="M229 160h22m-8-8l8 8l-8 8"
        fill="none"
        stroke="var(--muted)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Board x={263} tiles={ANSWER} />
    </SideFigure>
  );
}
