"use client";

import { useId, useRef } from "react";
import { Loop } from "./loop";
import side from "./side-figures.json";

/*
  LeetCode Anki in one picture: solve a problem, say how hard it felt, and it
  joins the map, linked to the problems it's related to.

  The card's wording and waits are the extension's. So are the map's dots and
  links, from its own layout code run on a made-up list of solved problems
  (`practice` in side-figures.json).
*/

const { rings, dots, web, solved, related } = side.practice;

const CODE = [
  "def rob(houses):",
  "    skip, take = 0, 0",
  "    for cash in houses:",
  "        best = max(skip, take)",
  "        take = skip + cash",
  "        skip = best",
  "    return max(skip, take)",
];
const KEYWORDS = /\b(def|for|in|return)\b/;
const CHARACTER = 7.2;
const LINE = 17;

const RATINGS = ["easy", "okay", "tricky", "hard"];
const RATED = 1; // okay, which brings a new problem back in 3 days

// When each thing happens, in seconds.
const TYPING = [0.3, 2.9];
const ACCEPTED = 3.2;
const CARD = 3.7;
const PRESS = 4.6;
const BACK = 5;
const FLIGHT = [5.4, 6.1];
// The problems it was linked to on arrival come first, then the ones solved later.
const LINKED = Object.fromEntries(
  [
    ["Climbing Stairs", 6.3],
    ["Maximum Subarray", 6.7],
    ["Best Time to Buy and Sell Stock", 7.1],
    ["House Robber II", 7.9],
    ["House Robber III", 8.5],
    ["House Robber IV", 9.1],
  ] as const,
);
const SECONDS = 9.9;

// `draw` fades in whatever has one of these, or draws it from its start if it's a line.
const appears = (second: number, line = false) => ({ "data-at": second, ...(line ? { "data-line": true } : {}) });
const LINE_STYLE = { pathLength: 1, strokeDasharray: 1, strokeLinecap: "butt" } as const;

const progress = (now: number, start: number, end: number) => Math.min(Math.max((now - start) / (end - start), 0), 1);
const ease = (part: number) => (1 - Math.cos(Math.PI * part)) / 2;

const fades = { opacity: "var(--shown, 1)" };
const halo = { paintOrder: "stroke", stroke: "#fff", strokeWidth: 4, strokeLinejoin: "round" } as const;

// Everything is in pixels at full size. Names go at x and y from the middle of the
// map. A thin line leads from each one to its dot, starting beside the name unless
// `from` says where. A name right by its dot has none.
type Label = {
  lines: string[];
  topic?: string;
  x: number;
  y: number;
  end?: boolean;
  from?: readonly [number, number] | null;
};
type Layout = {
  width: number;
  height: number;
  note: { x: number; y: number; end?: boolean };
  panel: number; // how wide the editor and the card are
  keys: number; // from one key to the next
  map: { x: number; y: number; scale: number };
  labels: Record<string, Label>;
};

const WIDE: Layout = {
  width: 776,
  height: 282,
  note: { x: 776, y: 277, end: true },
  panel: 276,
  keys: 46,
  map: { x: 537, y: 141, scale: 1 },
  labels: {
    "House Robber": { lines: ["House Robber"], topic: "dynamic programming", x: -134, y: 63, end: true },
    "Climbing Stairs": { lines: ["Climbing", "Stairs"], x: -44, y: 62, from: null },
    "Maximum Subarray": { lines: ["Maximum Subarray"], topic: "greedy", x: -134, y: -36, end: true },
    "Best Time to Buy and Sell Stock": {
      lines: ["Best Time to Buy", "and Sell Stock"],
      topic: "sliding window",
      x: 134,
      y: -62,
    },
    "House Robber II": { lines: ["House Robber II"], x: -134, y: 42, end: true },
    "House Robber III": { lines: ["House Robber III"], topic: "trees", x: 134, y: 92 },
    "House Robber IV": { lines: ["House Robber IV"], x: -134, y: 21, end: true },
  },
};

// On a phone the map goes under the card, with names above and below it instead of on its right.
const TALL: Layout = {
  width: 335,
  height: 566,
  note: { x: 0, y: 563 },
  panel: 335,
  keys: 54,
  map: { x: 228, y: 433, scale: 0.84 },
  labels: {
    "House Robber": { lines: ["House Robber"], topic: "dynamic programming", x: -110, y: 54, end: true },
    "Climbing Stairs": { lines: ["Climbing", "Stairs"], x: -36, y: 54, from: null },
    "Maximum Subarray": { lines: ["Maximum Subarray"], topic: "greedy", x: -110, y: -42, end: true },
    "Best Time to Buy and Sell Stock": {
      lines: ["Best Time to Buy and Sell Stock"],
      topic: "sliding window",
      x: 107,
      y: -124,
      end: true,
      from: [66, -105],
    },
    "House Robber II": { lines: ["House Robber II"], x: -110, y: 34, end: true },
    "House Robber III": { lines: ["House Robber III"], topic: "trees", x: 107, y: 117, end: true, from: [62, 105] },
    "House Robber IV": { lines: ["House Robber IV"], x: -110, y: 14, end: true },
  },
};

const CARD_TOP = 188;

function Editor({ panel, clip }: { panel: number; clip: string }) {
  return (
    <g>
      <rect x="0.5" y="0.5" width={panel - 1} height="173" rx="9" fill="#fff" stroke="#d4d4d4" />
      <path d={`M1 32.5H${panel - 1}`} stroke="#e6e6e6" />
      <text x="15" y="21" fontSize="13">
        <tspan fill="var(--ink)" fontWeight="600">
          House Robber
        </tspan>
        <tspan dx="7" fontStyle="italic" fontSize="12">
          Medium
        </tspan>
      </text>
      <g style={fades}>
        <g {...appears(ACCEPTED)} fill="var(--ink)">
          <path
            d={`M${panel - 86} 16.5l3.5 3.5l6.5 -7.5`}
            fill="none"
            stroke="var(--crimson)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x={panel - 15} y="21" textAnchor="end" fontSize="12.5" fontWeight="600">
            Accepted
          </text>
        </g>
        <clipPath id={clip}>
          {CODE.map((line, i) => (
            <rect key={line} x="0" y={40 + i * LINE} width={panel} height={LINE} />
          ))}
        </clipPath>
        <g clipPath={`url(#${clip})`} className="font-mono" fontSize="12" fill="var(--ink)">
          {CODE.map((line, i) => {
            const words = line.trimStart();
            return (
              <text
                key={line}
                x={15 + (line.length - words.length) * CHARACTER}
                y={53 + i * LINE}
                textLength={words.length * CHARACTER}
                lengthAdjust="spacingAndGlyphs"
              >
                {words.split(KEYWORDS).map((part, j) => (
                  <tspan key={j} fill={j % 2 ? "var(--crimson)" : undefined}>
                    {part}
                  </tspan>
                ))}
              </text>
            );
          })}
        </g>
        <rect data-part="caret" width="1.5" height="14" fill="var(--crimson)" visibility="hidden" />
      </g>
    </g>
  );
}

function Card({ panel, keys }: { panel: number; keys: number }) {
  const key = (rating: number, pressed: boolean) => {
    const left = 15 + rating * keys;
    return (
      <>
        <rect
          x={left}
          y="35"
          width="34"
          height="26"
          rx="5"
          fill={pressed ? "var(--crimson)" : "#fff"}
          stroke={pressed ? "var(--crimson)" : "#c4c4c4"}
        />
        <text x={left + 17} y="52.5" fontSize="13" fontWeight={pressed ? 600 : undefined} fill={pressed ? "#fff" : "var(--ink)"}>
          {rating + 1}
        </text>
      </>
    );
  };

  return (
    <g transform={`translate(0 ${CARD_TOP})`} style={fades}>
      <g {...appears(CARD)}>
        <rect x="0.5" y="0.5" width={panel - 1} height="92" rx="9" fill="#fff" stroke="#d4d4d4" />
        <text x="15" y="23" fontSize="13" fontWeight="600" fill="var(--ink)">
          How hard was it?
        </text>
        <g textAnchor="middle">
          {RATINGS.map((word, i) => (
            <g key={word}>
              {key(i, false)}
              <text x={15 + i * keys + 17} y="78" fontSize="11.5" fontStyle="italic">
                {word}
              </text>
            </g>
          ))}
          <g {...appears(PRESS)}>{key(RATED, true)}</g>
        </g>
        <g {...appears(BACK)} textAnchor="end">
          <text x={panel - 15} y="45" fontSize="11.5" fontStyle="italic">
            back in
          </text>
          <text x={panel - 15} y="62" fontSize="15" fontWeight="600" fill="var(--ink)">
            3 days
          </text>
        </g>
      </g>
    </g>
  );
}

function Name({ label, spot, strong }: { label: Label; spot: number[]; strong?: boolean }) {
  const { lines, topic, x, y, end, from = [x + (end ? 4 : -4), y - 4] } = label;
  return (
    <>
      {from ? <path d={`M${spot}L${from}`} stroke="#bdbdbd" strokeWidth="0.8" /> : null}
      <text
        textAnchor={end ? "end" : undefined}
        fontSize="12"
        fontWeight={strong ? 600 : undefined}
        fill={strong ? "var(--crimson)" : "var(--ink)"}
        {...halo}
      >
        {lines.map((line, i) => (
          <tspan key={line} x={x} y={y + i * 13.5}>
            {line}
          </tspan>
        ))}
        {topic ? (
          <tspan x={x} y={y + lines.length * 13.5} fontStyle="italic" fontWeight="400" fontSize="11.5" fill="var(--muted)">
            {topic}
          </tspan>
        ) : null}
      </text>
    </>
  );
}

const dotAt = ([x, y]: readonly number[]) => `M${x} ${y}h0`;

function PracticeMap({ map: { x, y, scale }, labels }: Pick<Layout, "map" | "labels">) {
  const place = (spot: number[]) => spot.map((value) => value * scale);
  return (
    <g transform={`translate(${x} ${y})`} strokeLinecap="round">
      <g transform={`scale(${scale})`} fill="none" strokeWidth={1 / scale}>
        {rings.map((radius) => (
          <circle key={radius} r={radius} stroke="#dcdcdc" strokeDasharray="1.5 5" />
        ))}
        <path d={web} stroke="#e4e4e4" />
        <path d={dots.map(dotAt).join("")} stroke="#c2c2c2" strokeWidth={4.4 / scale} />
        <g style={fades}>
          {related.map(({ name, web: others }) =>
            others ? <path key={name} {...appears(LINKED[name])} d={others} stroke="#e4e4e4" /> : null,
          )}
          {related.map(({ name, path }) => (
            <path
              key={name}
              {...appears(LINKED[name], true)}
              {...LINE_STYLE}
              d={path}
              stroke="var(--crimson)"
              strokeWidth={1.4 / scale}
            />
          ))}
        </g>
      </g>

      <g style={fades}>
        {related.map(({ name, spot }) => (
          <g key={name} {...appears(LINKED[name])}>
            <Name label={labels[name]} spot={place(spot)} />
            <path d={dotAt(place(spot))} stroke="var(--ink)" strokeWidth="6" />
          </g>
        ))}
        <circle data-part="ripple" cx={place(solved)[0]} cy={place(solved)[1]} fill="none" stroke="var(--crimson)" opacity="0" />
        <g {...appears(FLIGHT[1])}>
          <Name label={labels["House Robber"]} spot={place(solved)} strong />
          <path d={dotAt(place(solved))} stroke="var(--crimson)" strokeWidth="9" />
        </g>
      </g>
    </g>
  );
}

function Demo({ layout, className }: { layout: Layout; className?: string }) {
  const { width, height, note, panel, keys, map, labels } = layout;
  const picture = useRef<SVGSVGElement>(null);
  const flying = useRef<SVGCircleElement>(null);
  const clip = useId();

  const draw = (moment: number) => {
    const now = moment * SECONDS;
    const svg = picture.current;
    if (!svg) return;

    svg.querySelectorAll<SVGElement>("[data-at]").forEach((thing) => {
      const start = Number(thing.dataset.at);
      const shown = moment === 1 ? 1 : ease(progress(now, start, start + (thing.dataset.line ? 0.45 : 0.2)));
      if (thing.dataset.line) thing.style.strokeDashoffset = String(1 - shown);
      else thing.style.opacity = String(shown);
      thing.style.visibility = shown > 0 ? "visible" : "hidden";
    });

    // The code, a character at a time. Indents come for free, as in any editor.
    let left = Math.round(progress(now, TYPING[0], TYPING[1]) * CODE.join("").replace(/^ +/gm, "").length);
    const caret = svg.querySelector("[data-part=caret]");
    svg.querySelectorAll(`clipPath rect`).forEach((rect, i) => {
      const words = CODE[i].trimStart();
      const typed = Math.min(left, words.length);
      const end = 15 + (CODE[i].length - words.length + typed) * CHARACTER;
      rect.setAttribute("width", String(typed > 0 ? end : 0));
      if (left > 0 || i === 0) {
        caret?.setAttribute("x", String(end + 1));
        caret?.setAttribute("y", String(42 + i * LINE));
      }
      left -= typed;
    });
    caret?.setAttribute("visibility", now < ACCEPTED ? "visible" : "hidden");

    // The rated problem, on its way from the card to the map.
    const flown = ease(progress(now, FLIGHT[0], FLIGHT[1]));
    const from = [15 + RATED * keys + 17, CARD_TOP + 48];
    const to = [map.x + solved[0] * map.scale, map.y + solved[1] * map.scale];
    const bend = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 50];
    const [x, y] = from.map(
      (value, i) => value * (1 - flown) ** 2 + 2 * bend[i] * flown * (1 - flown) + to[i] * flown ** 2,
    );
    flying.current?.setAttribute("cx", x.toFixed(1));
    flying.current?.setAttribute("cy", y.toFixed(1));
    flying.current?.setAttribute("visibility", flown > 0 && flown < 1 ? "visible" : "hidden");

    const ripple = svg.querySelector("[data-part=ripple]");
    const spread = progress(now, FLIGHT[1], FLIGHT[1] + 0.7);
    ripple?.setAttribute("r", String(4 + 16 * spread));
    ripple?.setAttribute("opacity", spread > 0 ? String(1 - spread) : "0");
  };

  return (
    <div className={className}>
      <Loop seconds={SECONDS} rest={7} draw={draw}>
        <svg
          ref={picture}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="A solution to House Robber is accepted. A card asks how hard it was, 2 for okay is pressed, and the problem will be back in 3 days. Then it joins a ring of solved problems, with lines to the six it is related to: Climbing Stairs, Maximum Subarray, Best Time to Buy and Sell Stock, and House Robber II, III and IV."
          className="block w-full overflow-visible"
          fill="var(--muted)"
        >
          <text x={note.x} y={note.y} textAnchor={note.end ? "end" : undefined} fontSize="11.5" fontStyle="italic">
            sample data
          </text>
          <Editor panel={panel} clip={clip} />
          <Card panel={panel} keys={keys} />
          <PracticeMap map={map} labels={labels} />
          <circle ref={flying} r="4.5" fill="var(--crimson)" visibility="hidden" />
        </svg>
      </Loop>
    </div>
  );
}

export function PracticeFigure() {
  return (
    <>
      <Demo layout={WIDE} className="hidden md:block print:block" />
      <Demo layout={TALL} className="max-w-[360px] md:hidden print:hidden" />
    </>
  );
}
