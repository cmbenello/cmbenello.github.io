/*
  The serpent. It never stops: its head comes up somewhere, winds its way
  over the page, under and over whatever is there, and goes down again, and
  all of its body follows in the same line. From page to page it grows from a
  snake into a dragon.
*/

import type { Body } from "./body";
import { figureAt, type Figure } from "./figure";
import { between, smoothstep } from "./math";
import type { Quiet } from "./quiet";
import { around, through, type Ground, type Route, type Thing } from "./routes";
import { ALONG, LIFT, RING, SEEN, SHEET, TX, TY, WIDE, X, Y } from "./skin";
import { Way, type Moved } from "./way";

/** px/s that it goes, and that it darts off with when the page changes */
const CRUISE = 100;
const DART = 900;
/** px it goes unseen from page to page */
const AWAY = 420;
/** px it goes unseen from the end of one way to the next */
const GAP = [120, 420] as const;
/** and now and then all of it is gone for as many px */
const REST = [100, 400] as const;
/** ways that it tries before it picks one, and in each frame */
const TRIES = 160;
const AT_ONCE = 6;

/** What the pages offer it. */
export type Cover = {
  /** whether a page's scenery is there yet */
  ready: (page: number) => boolean;
  /** how far it has moved, px, and how visible it is */
  scene: (page: number) => readonly [number, number];
  /** what it can go round: clouds, or peaks */
  things: (page: number) => Thing[];
};

export class Serpent {
  ways: Way[] = [];
  /** px that its head has gone */
  gone = 0;

  private w = 1;
  private h = 1;
  private scale = 1;
  private page = 0;
  private pace = CRUISE;
  private age = 0;
  /** seconds that it still darts */
  private dart = 0;
  /** seconds until it sets out, and px at which it looks for the next way */
  private wait = 2.4;
  private next = 0;
  private streak = 0;
  /** where it has been, the latest first */
  private been: { x: number; y: number }[] = [];
  private readonly leaving = new Map<Way, number>();
  /** where it went out of sight last, and px that it stays there */
  private under: { x: number; y: number; heading: number } | null = null;
  private gap: number = GAP[0];
  /** the best way on it has found so far, and how many it has tried */
  private best: Route | null = null;
  private tries = 0;
  private things: Thing[] = [];

  constructor(
    private readonly quiet: Quiet,
    private readonly cover: Cover,
  ) {}

  size(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.scale = w < 600 ? 0.72 : 1;
  }

  get figure(): Figure {
    return figureAt(this.page, this.scale);
  }

  /** Is out of sight at once, and turns up on this page after a while. */
  settle(page: number) {
    this.page = page;
    this.ways = [];
    this.leaving.clear();
    this.streak = 0;
    this.next = this.gone;
    this.wait = Math.max(this.wait, 0.8);
    this.forget();
    this.under = null;
  }

  private forget() {
    this.best = null;
    this.tries = 0;
  }

  /** The page is changing: it darts off, and comes up over there. */
  travel(page: number) {
    this.page = page;
    for (const way of this.ways) if (!this.leaving.has(way)) this.leaving.set(way, 0);
    this.dart = 0.45;
    this.streak = 0;
    this.been.length = 0;
    // on from here, wherever it is by now
    const way = this.ways[this.ways.length - 1];
    if (way?.count) {
      const { rings } = way;
      this.under = { x: rings[X], y: rings[Y], heading: Math.atan2(rings[TY], rings[TX]) };
    }
    this.gap = AWAY;
    this.next = this.gone + this.gap;
    this.forget();
  }

  /** Lies still, for readers who prefer no motion. */
  rest() {
    this.ways = [];
    this.forget();
    this.look(TRIES * 2);
    const way = this.setOut();
    if (!way) return;
    this.gone = way.from + way.length * 0.72;
    this.lie();
  }

  /** Lies where it is, for when something else has moved. */
  lie() {
    for (const way of this.ways) {
      way.heed(this.quiet, 1);
      way.place(this.gone);
    }
  }

  get visible() {
    return this.ways.some((way) => way.count > 0);
  }

  step(dt: number) {
    this.age += dt;
    this.dart -= dt;
    const goal = this.dart > 0 ? DART : CRUISE * (1 + 0.14 * Math.sin(this.age * 0.7) + 0.07 * Math.sin(this.age * 1.9));
    this.pace += (goal - this.pace) * (1 - Math.exp(-dt / (goal > this.pace ? 0.12 : 0.55)));
    this.gone += this.pace * dt;
    const ready = this.cover.ready(this.page);
    if (this.wait > 0 || !ready) {
      this.wait -= dt;
      this.next = Math.max(this.next, this.gone);
    }
    if (ready && this.wait < 0.6 && this.next - this.gone < 300) this.look(AT_ONCE);
    if (this.wait <= 0 && this.gone >= this.next && this.tries >= TRIES) {
      const way = this.setOut();
      this.next = this.gone + 200;
      if (way) {
        this.gap = between(...GAP) * this.scale;
        this.next = this.gone + way.length + this.gap;
        if (++this.streak >= 2 + Math.floor(Math.random() * 2)) {
          this.streak = 0;
          this.next += way.figure.length + between(...REST) * this.scale;
          // by then it could be anywhere
          this.under = null;
        }
      }
    }
    for (const way of this.ways) {
      const left = this.leaving.get(way);
      if (left !== undefined) this.leaving.set(way, left + dt);
      way.heed(this.quiet, 1 - Math.exp(-dt / 0.3));
      way.place(this.gone);
    }
    this.ways = this.ways.filter((way) => {
      if (!way.done(this.gone) && (this.leaving.get(way) ?? 0) < 1) return true;
      this.leaving.delete(way);
      return false;
    });
  }

  /** Tries a few ways on from here. */
  private look(count: number) {
    if (this.tries >= TRIES * 2) return;
    const { page, w, h, scale, quiet, been } = this;
    const { radius, length } = this.figure;
    if (this.tries === 0) this.things = page === 1 || page === 2 ? this.cover.things(page) : [];
    const ground: Ground = {
      w, h, scale, quiet, radius, length,
      pace: CRUISE,
      tight: scale < 1,
      news: (x, y) => {
        let fresh = 1;
        for (let i = 0; i < been.length; i++) {
          const near = 1 - Math.hypot(been[i].x - x, been[i].y - y) / (170 * scale);
          if (near > 0) fresh = Math.min(fresh, 1 - near * Math.pow(0.92, i));
        }
        return fresh;
      },
      last: this.under && { ...this.under, gap: this.gap },
    };
    for (let i = 0; i < count; i++) {
      this.tries++;
      // where there is nothing to go round, it comes up from below
      const round = this.things.length > 0 && (this.best || this.tries <= TRIES / 2);
      const route = round ? around(ground, this.things) : through(ground);
      if (route && route.score > (this.best?.score ?? -Infinity)) this.best = route;
    }
  }

  /** Takes the best way it has found. */
  private setOut() {
    const { page, best } = this;
    this.forget();
    if (!best) return null;
    const { line, look, ends } = best;
    const { x, y } = line;
    const n = x.length - 1;
    this.under = { x: x[n], y: y[n], heading: Math.atan2(y[n] - y[n - 4], x[n] - x[n - 4]) };
    for (let i = 0; i < line.x.length; i += 20) {
      if (line.lift[i] > 0) this.been.unshift({ x: line.x[i], y: line.y[i] });
    }
    this.been.length = Math.min(this.been.length, 24);
    const moved: Moved = () => {
      const [slid, seen] = this.cover.scene(page);
      const [from, to] = [0, 1].map((i): [number, number] => {
        const end = ends?.[i];
        if (!end) return [0, slid];
        const now = end.print();
        return [now.x - end.x, now.y - end.y + slid];
      });
      return { from, to, seen: seen * (1 - smoothstep(0, 0.35, this.leaving.get(way) ?? 0)) };
    };
    const way: Way = new Way(line, look, this.figure, moved);
    way.heed(this.quiet, 1);
    way.from = this.gone;
    this.ways.push(way);
    return way;
  }

  /** [x, y, w, h] around everything that the scenery could be in front of, or null */
  bounds(): [number, number, number, number] | null {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const { rings, count, look } of this.ways) {
      if (look.sheet === 1) continue;
      for (let k = 0; k < count * RING; k += RING * 3) {
        x0 = Math.min(x0, rings[k + X]);
        y0 = Math.min(y0, rings[k + Y]);
        x1 = Math.max(x1, rings[k + X]);
        y1 = Math.max(y1, rings[k + Y]);
      }
    }
    if (x0 > x1) return null;
    const pad = 80;
    return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2];
  }

  /** Tells the scenery where the body touches it, and how it moves. */
  press(body: Body) {
    body.count = 0;
    const most = body.x.length;
    for (const { rings, count, figure } of this.ways) {
      let last = -Infinity;
      for (let i = 0; i < count && body.count < most; i++) {
        const k = i * RING;
        const along = rings[k + ALONG];
        if (along - last < 14) continue;
        last = along;
        const above = smoothstep(-figure.radius, figure.radius * 0.6, rings[k + LIFT]);
        const up = rings[k + SEEN] * (1 - rings[k + SHEET] * (1 - above));
        if (up < 0.02) continue;
        const j = body.count++;
        body.x[j] = rings[k + X];
        body.y[j] = rings[k + Y];
        body.vx[j] = rings[k + TX] * this.pace;
        body.vy[j] = rings[k + TY] * this.pace;
        body.half[j] = Math.max(rings[k + WIDE], figure.radius * 0.4);
        body.up[j] = up;
      }
    }
  }
}
