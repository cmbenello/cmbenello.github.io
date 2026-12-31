/* The two ink themes, and a cross-fade that tracks the page's CSS transition. */

export type Rgb = readonly [number, number, number];

export type Theme = {
  /** must equal the page background: the serpent is filled with it */
  paper: Rgb;
  ink: Rgb;
  eye: Rgb;
  /** 1 = pale ink on a dark page, 0 = dark ink on a pale page */
  night: number;
};

export const NIGHT: Theme = {
  paper: [30, 33, 40],
  ink: [230, 225, 216],
  eye: [108, 170, 232],
  night: 1,
};

export const DAY: Theme = {
  paper: [246, 231, 198],
  ink: [192, 42, 50],
  eye: [192, 42, 50],
  night: 0,
};

const FADE_MS = 700;

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/** CSS `ease`, i.e. cubic-bezier(0.25, 0.1, 0.25, 1) */
const cssEase = (x: number) => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bezier = (a: number, b: number, u: number) =>
    3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (bezier(0.25, 0.25, mid) < x) lo = mid;
    else hi = mid;
  }
  return bezier(0.1, 1, (lo + hi) / 2);
};

export class ThemeFade {
  private from: Theme;
  private to: Theme;
  private start = -Infinity;

  constructor(initial: Theme) {
    this.from = initial;
    this.to = initial;
  }

  set(next: Theme, now: number) {
    if (next === this.to) return;
    this.from = this.at(now);
    this.to = next;
    this.start = now;
  }

  get done() {
    return this.from === this.to;
  }

  at(now: number): Theme {
    const k = cssEase((now - this.start) / FADE_MS);
    if (k >= 1) {
      this.from = this.to;
      return this.to;
    }
    return {
      paper: mix(this.from.paper, this.to.paper, k),
      ink: mix(this.from.ink, this.to.ink, k),
      eye: mix(this.from.eye, this.to.eye, k),
      night: this.from.night + (this.to.night - this.from.night) * k,
    };
  }
}
