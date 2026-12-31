import type { ReactNode } from "react";
import route from "./tube-route.json";

/*
  The two figures in Projects, drawn from real results in the page's own colors.
  tube-route.json holds the route CovTSP's demo shows (web/sample.json in that
  repo), projected to this figure's size.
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
