"use client";

import { useId, useRef } from "react";
import { dotsAt, fades, Picture } from "./figures";
import { Loop } from "./loop";
import side from "./side-figures.json";

/*
  LeetCode Anki in three scenes: solve a problem, say how hard it felt, and it
  joins the map of everything solved, linked to the problems it's related to.

  The map is Charles's own. Its dots and their number come from the screenshot on
  the full version (public/images/projects/leetcode-anki.png), which has no names
  on it, so the five problems named here sit on dots of the right topic and
  difficulty.
*/

const { rings, dots } = side.practice;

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
const LEFT = 18;
const CHARACTER = 7.8;
const LINE = 19;
const FIRST_LINE = 59;

const RATINGS = ["easy", "okay", "tricky", "hard"];
const RATED = 1; // okay, which brings a new problem back in 3 days
const KEY = 46; // from one key to the next
const CARD_TOP = 92;

// The map, and where the curves from House Robber to its relatives bend: an angle
// clockwise from the top and a distance, so that they go around the number.
const MAP = [99, 100];
const NAMES = 199; // where they start, to the right of the map
const polar = (degrees: number, radius: number) => {
  const angle = (degrees * Math.PI) / 180;
  return [radius * Math.sin(angle), -radius * Math.cos(angle)].map((value) => Number(value.toFixed(1)));
};
const SOLVED = dots[131];
const OTHERS = dots.filter((dot) => dot !== SOLVED);
const RELATED = [
  { lines: ["House Robber II"], dot: dots[143], bend: polar(243, 46), at: 7.4 },
  { lines: ["House Robber III"], dot: dots[69], bend: polar(172, 32), at: 7.9 },
  { lines: ["Maximum Subarray"], dot: dots[159], bend: polar(261, 34), at: 8.4 },
  { lines: ["Best Time to Buy", "and Sell Stock"], dot: dots[41], bend: polar(325, 92), at: 8.9 },
];

// When everything else happens, in seconds.
const TYPING = [0.3, 2.5];
const ACCEPTED = 2.7;
const CARD = 3.2;
const PRESS = 4;
const BACK = 4.3;
const CARD_CLOSES = 5.1;
const MAP_OPENS = 5.2;
const LANDS = 6.8; // the new problem, on a map that has filled up by then
const SECONDS = 9.6;

// `draw` fades in whatever has one of these, or draws it from its start if it's a
// line, and takes it away again at `until`. What it takes away isn't in the finished picture.
const appears = (at: number, { until, line }: { until?: number; line?: boolean } = {}) => ({
  "data-at": at,
  ...(until ? { "data-until": until, style: { visibility: "hidden" } as const } : {}),
  ...(line ? { "data-line": true } : {}),
});

const progress = (now: number, start: number, end: number) => Math.min(Math.max((now - start) / (end - start), 0), 1);
const ease = (part: number) => (1 - Math.cos(Math.PI * part)) / 2;

function Editor({ clip }: { clip: string }) {
  return (
    <g {...appears(0, { until: CARD_CLOSES })}>
      <text x={LEFT} y="23" fontSize="13.5">
        <tspan fill="var(--ink)" fontWeight="600">
          House Robber
        </tspan>
        <tspan dx="7" fontStyle="italic" fontSize="12">
          Medium
        </tspan>
      </text>
      <path d="M0 36.5H320" stroke="#e6e6e6" />
      <g {...appears(ACCEPTED, { until: CARD_CLOSES })}>
        <path
          d="M228 18.5l3.5 3.5l6.5 -7.5"
          fill="none"
          stroke="var(--crimson)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="302" y="23" textAnchor="end" fontSize="13" fontWeight="600" fill="var(--ink)">
          Accepted
        </text>
      </g>
      <clipPath id={clip}>
        {CODE.map((line, i) => (
          <rect key={line} x="0" y={FIRST_LINE - 14 + i * LINE} width="320" height={LINE} />
        ))}
      </clipPath>
      <g clipPath={`url(#${clip})`} className="font-mono" fontSize="13" fill="var(--ink)">
        {CODE.map((line, i) => {
          const words = line.trimStart();
          return (
            <text
              key={line}
              x={LEFT + (line.length - words.length) * CHARACTER}
              y={FIRST_LINE + i * LINE}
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
      <rect data-part="caret" width="1.5" height="15" fill="var(--crimson)" />
    </g>
  );
}

function Card() {
  const key = (rating: number, pressed: boolean) => {
    const left = 16 + rating * KEY;
    return (
      <>
        <rect
          x={left}
          y="36"
          width="34"
          height="27"
          rx="5"
          fill={pressed ? "var(--crimson)" : "#fff"}
          stroke={pressed ? "var(--crimson)" : "#c4c4c4"}
        />
        <text x={left + 17} y="54" fontSize="13.5" fontWeight={pressed ? 600 : undefined} fill={pressed ? "#fff" : "var(--ink)"}>
          {rating + 1}
        </text>
      </>
    );
  };

  return (
    <g {...appears(CARD, { until: CARD_CLOSES })}>
      <path d="M1 37.5H319V188a11 11 0 0 1 -11 11H12a11 11 0 0 1 -11 -11z" fill="#fff" fillOpacity="0.65" />
      <g transform={`translate(10 ${CARD_TOP})`}>
        <rect x="0.5" y="0.5" width="299" height="97" rx="9" fill="#fff" stroke="#c9c9c9" />
        <text x="16" y="24" fontSize="13.5" fontWeight="600" fill="var(--ink)">
          How hard was it?
        </text>
        <g textAnchor="middle">
          {RATINGS.map((word, i) => (
            <g key={word}>
              {key(i, false)}
              <text x={16 + i * KEY + 17} y="80" fontStyle="italic">
                {word}
              </text>
            </g>
          ))}
          <g {...appears(PRESS, { until: CARD_CLOSES })}>{key(RATED, true)}</g>
        </g>
        <g {...appears(BACK, { until: CARD_CLOSES })} textAnchor="end">
          <text x="284" y="47" fontStyle="italic">
            back in
          </text>
          <text x="284" y="65" fontSize="17" fontWeight="600" fill="var(--ink)">
            3 days
          </text>
        </g>
      </g>
    </g>
  );
}

function PracticeMap() {
  const curve = { pathLength: 1, strokeDasharray: 1 } as const;
  return (
    <g style={fades}>
      <g {...appears(MAP_OPENS)}>
        <g transform={`translate(${MAP})`} strokeLinecap="round">
          <g fill="none">
            {rings.map((radius) => (
              <circle key={radius} r={radius} stroke="#d9d9d9" strokeDasharray="0.8 4" strokeWidth="0.8" />
            ))}
            {RELATED.map(({ dot, bend, at }) => (
              <path
                key={at}
                {...appears(at, { line: true })}
                {...curve}
                d={`M${SOLVED}Q${bend} ${dot}`}
                stroke="var(--crimson)"
                strokeWidth="1.3"
                strokeLinecap="butt"
              />
            ))}
          </g>
          <path data-part="dots" d={dotsAt(OTHERS)} stroke="#949494" strokeWidth="2.4" />
          {RELATED.map(({ dot, at }) => (
            <path key={at} {...appears(at)} d={dotsAt([dot])} stroke="var(--ink)" strokeWidth="5" />
          ))}
          <circle data-part="ripple" cx={SOLVED[0]} cy={SOLVED[1]} fill="none" stroke="var(--crimson)" opacity="0" />
          <path {...appears(LANDS)} d={dotsAt([SOLVED])} stroke="var(--crimson)" strokeWidth="8" />
          <g textAnchor="middle">
            <text data-part="count" y="2" fontSize="33" fontWeight="600" fill="var(--ink)">
              {dots.length}
            </text>
            <text y="15" fontSize="10">
              problems solved
            </text>
          </g>
        </g>

        <g {...appears(LANDS)}>
          <text x={NAMES} y="52" fontSize="13" fontWeight="600" fill="var(--crimson)">
            House Robber
          </text>
          <text x={NAMES} y="67" fontSize="11.5" fontStyle="italic">
            is related to
          </text>
        </g>
        {RELATED.map(({ lines, at }, i) => (
          <text key={at} {...appears(at)} fontSize="11.5" fill="var(--ink)">
            {lines.map((line, j) => (
              <tspan key={line} x={NAMES} y={88 + i * 18 + j * 13.5}>
                {line}
              </tspan>
            ))}
          </text>
        ))}
      </g>
    </g>
  );
}

export function PracticeFigure() {
  const picture = useRef<SVGSVGElement>(null);
  const clip = useId();

  const draw = (moment: number) => {
    const now = moment * SECONDS;
    const svg = picture.current;
    if (!svg) return;
    const part = (name: string) => svg.querySelector(`[data-part=${name}]`);

    svg.querySelectorAll<SVGElement>("[data-at]").forEach((thing) => {
      const { at, until, line } = thing.dataset;
      let shown = ease(progress(now, Number(at), Number(at) + (line ? 0.45 : 0.2)));
      if (until) shown *= 1 - ease(progress(now, Number(until), Number(until) + 0.2));
      if (line) thing.style.strokeDashoffset = String(1 - shown);
      else thing.style.opacity = String(shown);
      thing.style.visibility = shown > 0 ? "inherit" : "hidden";
    });

    // The code, a character at a time. Indents come for free, as in any editor.
    let left = Math.round(progress(now, TYPING[0], TYPING[1]) * CODE.join("").replace(/^ +/gm, "").length);
    svg.querySelectorAll("clipPath rect").forEach((rect, i) => {
      const words = CODE[i].trimStart();
      const typed = Math.min(left, words.length);
      const end = LEFT + (CODE[i].length - words.length + typed) * CHARACTER;
      rect.setAttribute("width", String(typed > 0 ? end : 0));
      if (left > 0 || i === 0) {
        part("caret")?.setAttribute("x", String(end + 1));
        part("caret")?.setAttribute("y", String(FIRST_LINE - 12 + i * LINE));
      }
      left -= typed;
    });
    part("caret")?.setAttribute("opacity", now < ACCEPTED ? "1" : "0");

    // The problems solved before, clockwise from the top.
    const before = Math.round(progress(now, MAP_OPENS + 0.1, LANDS - 0.1) * OTHERS.length);
    part("dots")?.setAttribute("d", dotsAt(OTHERS.slice(0, before)));
    const count = part("count");
    if (count) count.textContent = String(now < LANDS ? before : dots.length);
    count?.setAttribute("fill", now >= LANDS && now < LANDS + 0.6 ? "var(--crimson)" : "var(--ink)");

    // The new one is what's left of its key on the card. It waits there, then joins them.
    const flown = ease(progress(now, LANDS - 0.5, LANDS));
    const from = [10 + 16 + RATED * KEY + 17, CARD_TOP + 49.5];
    const to = [MAP[0] + SOLVED[0], MAP[1] + SOLVED[1]];
    const bend = [(from[0] + to[0]) / 2, from[1] - 40];
    const [x, y] = from.map((value, i) => value * (1 - flown) ** 2 + 2 * bend[i] * flown * (1 - flown) + to[i] * flown ** 2);
    part("flying")?.setAttribute("cx", x.toFixed(1));
    part("flying")?.setAttribute("cy", y.toFixed(1));
    part("flying")?.setAttribute("visibility", now > CARD_CLOSES && flown < 1 ? "visible" : "hidden");

    const spread = progress(now, LANDS, LANDS + 0.7);
    part("ripple")?.setAttribute("r", String(4 + 14 * spread));
    part("ripple")?.setAttribute("opacity", spread > 0 ? String(1 - spread) : "0");
  };

  return (
    <Loop seconds={SECONDS} draw={draw}>
      <Picture
        ref={picture}
        label={`A solution to House Robber is accepted. A card asks how hard it was, 2 for okay is pressed, and the problem will be back in 3 days. Then it joins a ring of ${dots.length} solved problems, with lines to four it is related to: House Robber II and III, Maximum Subarray, and Best Time to Buy and Sell Stock.`}
      >
        <Editor clip={clip} />
        <Card />
        <PracticeMap />
        <circle data-part="flying" r="4" fill="var(--crimson)" visibility="hidden" />
      </Picture>
    </Loop>
  );
}
