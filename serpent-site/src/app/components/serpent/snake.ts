/*
  Where and when it shows. It is one long body that stays out of sight, and
  now and then stretches of its back come up, one after the other along its
  way: through the stars, round a cloud, from behind a ridge or the edge of a
  card. Its head never does.
*/

import { Arch, RINGS, newRing, type Look, type Moved, type Shape } from "./arch";
import type { Body } from "./body";
import { TAU, between, clamp, smoothstep } from "./math";
import type { Plate, Print } from "./plates";
import type { Card, Quiet } from "./quiet";
import { bow, reachOf, turn, type Bow } from "./shapes";

/** px/s that the body slides */
const SLIDE = 50;
/** half its width, px */
const RADIUS = 13;
/** how far up the page an arch seems to lean for each px it comes toward the reader */
const LEAN = 0.8;
/** the steepest an arch lies across the sky, radians: any more and one leg hides behind the other */
const LEVEL = 0.26;
/** seconds that a stretch stays up */
const STAY = [7, 10] as const;
/** seconds between one stretch coming up and the next */
const NEXT = [0.9, 1.9] as const;
/** seconds that nothing shows */
const REST = [3, 6.5] as const;
/** seconds after a page has come into view */
const SETTLE = 1.6;
/** between two pages, all of it can just be made out far below: how well, 0..1 */
const BELOW = 0.6;
/** and the seconds it takes to come into view, and to melt away again */
const NEAR = 0.07;
const MELT = 0.5;

export type Cloud = {
  /** where it is by now */
  print: () => Print;
  plate: Plate;
  /** how well it hides a spot, 0..1 */
  hides: (x: number, y: number) => number;
};

/** What the pages offer it to hide in. */
export type Cover = {
  /** the clouds it can wrap round */
  clouds: () => Cloud[];
  /** how well the ridges hide a spot, 0..1 */
  ridge: (x: number, y: number) => number;
  /** px from the top at which the mist in the valleys has swallowed it */
  mist: () => number;
  /** how far a page's scenery has moved down, px, and how visible it is */
  scene: (page: number) => readonly [number, number];
  /** px that a card has moved down since it was measured */
  card: (card: Card) => number;
};

type Found = { shape: Shape; look: Look; moved?: Moved };

const ring = newRing();

export class Serpent {
  arches: Arch[] = [];
  /** px that it has slid along */
  slid = 0;
  /** the whole of it, far below, for when the page changes */
  readonly below: Arch;

  private w = 1;
  private h = 1;
  /** drawn smaller on small screens */
  private scale = 1;
  private page = 0;
  /** where the reader is between the pages, and how visible that makes it */
  private at = 0;
  private passing = 0;
  /** seconds until it shows again */
  private wait = 2.6;
  /** where it was last */
  private last = { x: -1e4, y: -1e4 };

  constructor(
    private readonly quiet: Quiet,
    private readonly cover: Cover,
  ) {
    const phase = Math.random() * TAU;
    const long: Shape = (q, _up, _age, it) => {
      const { w, h, slid } = this;
      // the reader passes along it, and it swims a little by itself
      const s = this.at * 1.1 + slid / 400;
      it.fx = it.x = w * (0.5 + 0.2 * Math.sin(phase + (s + q * 0.62) * Math.PI) + 0.07 * Math.sin(s * 4.5 + q * 4.1));
      it.fy = it.y = h * (0.5 + q * 0.62);
      it.lift = RADIUS * 2;
    };
    const look = { radius: RADIUS * 1.7, soft: 1, grain: 0, shadow: BELOW, deep: true };
    this.below = new Arch(long, look, 1, Infinity, () => [0, this.passing]);
  }

  size(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.scale = w < 600 ? 0.72 : 1;
  }

  /** Is out of sight at once, and turns up on this page after a while. */
  settle(page: number) {
    this.page = page;
    this.arches = [];
    this.wait = Math.max(this.wait, SETTLE);
  }

  /** The page is changing: whatever is up goes under, and it comes up there. */
  travel(page: number) {
    this.page = page;
    for (const arch of this.arches) arch.leave();
    this.arches = this.arches.filter((arch) => arch.age > 0);
    this.wait = SETTLE;
  }

  /** Goes under wherever text has moved over it. */
  makeWay() {
    for (const arch of this.arches) {
      let over = 0;
      for (let k = -3; k <= 3; k++) {
        const [x, y] = arch.place(k / 5);
        if (this.quiet.at(x, y) <= 0 && this.quiet.behind(x, y) === 0) over++;
      }
      if (over > 2) arch.leave();
    }
  }

  /** Lies still, for readers who prefer no motion. */
  rest() {
    this.arches = this.plan();
    for (const arch of this.arches) arch.rest();
  }

  get visible() {
    return this.arches.some((arch) => arch.up > 0.02);
  }

  /** @param at where the reader is between the pages */
  step(dt: number, at: number) {
    this.at = at;
    this.slid += SLIDE * dt;
    const goal = smoothstep(0.1, 0.45, Math.abs(at - Math.round(at)));
    this.passing += (goal - this.passing) * (1 - Math.exp(-dt / (goal > this.passing ? NEAR : MELT)));
    this.below.rest();
    for (const arch of this.arches) arch.step(dt);
    this.arches = this.arches.filter((arch) => !arch.done);
    if (this.arches.length > 0) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.arches = this.plan();
    this.wait = between(...REST);
  }

  private plan() {
    const { page } = this;
    let found =
      page === 0 ? this.throughStars()
      : page === 1 ? this.roundClouds()
      : page === 2 ? this.behindRidges()
      : this.behindCards();
    // not every one of them, or it would feel like clockwork
    const count = Math.min(found.length, 1 + Math.floor(Math.random() * 3.4));
    const first = Math.floor(Math.random() * (found.length - count + 1));
    found = found.slice(first, first + count);

    // they come up one after the other and go down in the same order
    let wait = 0;
    return found.map(({ shape, look, moved = () => this.cover.scene(page) }) => {
      const arch = new Arch(shape, look, -wait, between(...STAY), moved);
      wait += between(...NEXT);
      return arch;
    });
  }

  /**
   * How much blank space an arch has around it: 1 is plenty, below 0 it is
   * behind text.
   * @param needs px around it that are plenty
   * @param feet whether its feet are in the open as well
   */
  private fit(b: Bow, needs: number, feet: boolean) {
    const shape = bow(b);
    const radius = RADIUS * this.scale;
    let sum = 0;
    for (let k = -3; k <= 3; k++) {
      shape(k / (feet ? 3.4 : 4), 1, 0, ring);
      const room = this.quiet.at(ring.x, ring.y);
      if (feet ? room < radius : room < 4 && Math.abs(k) < 3) sum -= 1.2;
      sum += clamp((room - radius) / needs, -1, 1);
    }
    return sum / 7;
  }

  /** px between a spot and where it last was, as a share of the page */
  private news(x: number, y: number) {
    return Math.min(1, Math.hypot(x - this.last.x, y - this.last.y) / (0.4 * this.w));
  }

  /** Its back breaks through the sky in up to three places along one way. */
  private throughStars(): Found[] {
    const { w, h, scale } = this;
    const radius = RADIUS * scale;
    let found: Bow[] = [];
    let best = -Infinity;
    for (let i = 0; i < 160; i++) {
      const x = between(0.06, 0.94) * w;
      const y = between(0.08, 0.95) * h;
      const way = Math.random() < 0.5 ? 0 : Math.PI;
      const heading = way + between(-0.45, 0.45);
      const bend = between(-1, 1) / (420 * scale);
      const gap = between(250, 320) * scale;
      const bows: Bow[] = [];
      let score = this.news(x, y) * 0.5;
      for (const k of [-1, 0, 1]) {
        const s = k * gap;
        const b: Bow = {
          x: x + Math.cos(heading + (bend * s) / 2) * s,
          y: y + Math.sin(heading + (bend * s) / 2) * s,
          heading: way + clamp(heading - way + bend * s, -LEVEL, LEVEL),
          bend: between(-1, 1) / (520 * scale),
          half: between(66, 96) * scale,
          tall: between(68, 98) * scale,
          deep: radius + 5,
          out: [0, -LEAN, 1],
          speed: SLIDE,
          behind: 0,
          above: (_x, _y, out) => out,
        };
        const fit = this.fit(b, 34, true);
        if (fit < 0.35) continue;
        bows.push(b);
        score += fit;
      }
      if (bows.length === 0) score -= 9;
      if (score > best) {
        best = score;
        found = bows;
      }
    }
    if (found.length > 0) this.last = { x: found[0].x, y: found[0].y };
    const look = { radius, soft: 7, grain: 9, shadow: 1, through: true };
    return found.map((b) => ({ shape: bow(b), look }));
  }

  /** One turn round each of a few clouds, or more round a big one, all wound the same way. */
  private roundClouds(): Found[] {
    const { w, h, scale, quiet } = this;
    const radius = RADIUS * scale;
    const way = Math.random() < 0.5 ? 1 : -1;
    const rise = Math.random() < 0.5 ? 1 : -1;
    const tried: { shape: Shape; x: number; y: number; score: number }[] = [];
    for (const { print, plate, hides } of this.cover.clouds()) {
      const p = print();
      const wide = Math.abs(p.halfW);
      const thick = plate.foot.map((foot, i) => foot - plate.top[i]);
      const most = Math.max(...thick);
      for (let i = 0; i < 12; i++) {
        const u = between(-0.6, 0.6);
        // the thick of it, not the tail
        const here = thick[Math.floor((u * 0.5 + 0.5) * thick.length)];
        if (here < most * 0.62) continue;
        // loosely, so that it lies across it at a slant
        const step = (Math.max(150 * scale, here * p.halfH * between(1.2, 1.6)) / wide) * way;
        const shape = turn({ print, plate, u, step: step * Math.sign(p.halfW), rise, radius });
        let score = Math.random() * 0.3;
        for (const q of [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]) {
          shape(q, 1, 0, ring);
          const room = quiet.at(ring.x, ring.y);
          score += room < radius + 4 ? -0.6 : Math.min(1, room / 90) / 7;
        }
        // where it stops, the cloud has to be in front of it
        for (const q of [-0.95, -0.85, -0.75, 0.75, 0.85, 0.95]) {
          shape(q, 1, 0, ring);
          score -= 0.7 * (1 - hides(ring.x, ring.y));
        }
        shape(0, 1, 0, ring);
        score += this.news(ring.x, ring.y) * 0.4;
        if (ring.x > 0 && ring.x < w && ring.y > 0 && ring.y < h) {
          tried.push({ shape, x: ring.x, y: ring.y, score });
        }
      }
    }
    const found = this.apart(tried, 175 * scale, -0.4);
    found.sort((a, b) => (a.x - b.x) * way);
    const look = { radius, soft: 12, grain: 5, shadow: 0 };
    return found.map(({ shape }) => ({ shape, look }));
  }

  /**
   * The best place, and up to two others that go with it: near enough to be the
   * same body, but not on top of each other.
   */
  private apart<T extends { x: number; y: number; score: number }>(tried: T[], gap: number, least: number) {
    const found: T[] = [];
    while (found.length < 3) {
      let best = found.length > 0 ? least : -Infinity;
      let next: T | null = null;
      for (const one of tried) {
        let near = Infinity;
        for (const o of found) near = Math.min(near, Math.hypot(o.x - one.x, (o.y - one.y) * 1.6));
        if (near < gap) continue;
        const score = one.score - (found.length > 0 ? Math.max(0, near - gap * 1.6) / gap : 0);
        if (score > best) {
          best = score;
          next = one;
        }
      }
      if (!next) break;
      found.push(next);
    }
    if (found.length > 0) this.last = { x: found[0].x, y: found[0].y };
    return found;
  }

  /** Up from behind the ridges, with its feet in the mist or behind the nearer ones. */
  private behindRidges(): Found[] {
    const { w, h, scale, quiet, cover } = this;
    const radius = RADIUS * scale;
    const mist = cover.mist();
    const way = Math.random() < 0.5 ? 0 : Math.PI;
    const tried: { b: Bow; score: number }[] = [];
    for (let i = 0; i < 220; i++) {
      const b: Bow = {
        x: between(0.06, 0.94) * w,
        y: mist + between(-0.16, 0.06) * h,
        heading: way + between(-0.22, 0.22),
        bend: 0,
        half: between(62, 118) * scale,
        tall: between(64, 128) * scale,
        deep: radius * 2 + 14,
        out: [between(-0.2, 0.2), -1, 0.3],
        speed: SLIDE,
        behind: 1,
        above: (_x, y) => mist - y,
      };
      const shape = bow(b);
      let shows = 0;
      let text = 0;
      let foot = 0;
      for (let k = -6; k <= 6; k++) {
        shape(k / 6, 1, 0, ring);
        const hidden = Math.max(cover.ridge(ring.x, ring.y), clamp(1 - ring.lift / 30, 0, 1));
        if (Math.abs(k) === 6) foot += hidden / 2;
        shows += (1 - hidden) / 13;
        if (quiet.at(ring.x, ring.y) < radius + 9) text += (1 - hidden) / 13;
      }
      const score =
        1 - Math.abs(shows - 0.62) * 1.6 + foot * 1.4 - text * 6 + this.news(b.x, b.y) * 0.3;
      // never with a foot in the open, and with no more than a foot behind text
      if (shows > 0.3 && foot > 0.9 && text < 0.16) tried.push({ b, score });
    }
    tried.sort((a, b) => b.score - a.score);
    const found: Bow[] = [];
    for (const { b, score } of tried) {
      if (found.length === 3 || score < 1) break;
      if (found.every((o) => Math.abs(o.x - b.x) > (o.half + b.half) * 1.25)) found.push(b);
    }
    found.sort((a, b) => (a.x - b.x) * Math.cos(way));
    if (found.length > 0) this.last = { x: found[0].x, y: found[0].y };
    const look = { radius, soft: 34, grain: 0, shadow: 0, through: true };
    return found.map((b) => ({ shape: bow(b), look }));
  }

  /** Out from behind the edge of a card, and back in behind it. */
  private behindCards(): Found[] {
    const { w, h, scale, quiet, cover } = this;
    const radius = RADIUS * scale;
    const way = Math.random() < 0.5 ? 1 : -1;
    const tried: { b: Bow; score: number; card: Card }[] = [];
    for (const card of quiet.cards) {
      const { x0, y0, x1, y1 } = card;
      for (let i = 0; i < 60; i++) {
        const side = i % 4;
        const across = side % 2 === 0;
        const out = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
        const x = across ? between(x0, x1) : side === 1 ? x1 : x0;
        const y = across ? (side === 0 ? y0 : y1) : between(y0, y1);
        if (x < 0 || y < 0 || x > w || y > h) continue;
        // as far out as there is room
        let tall = 0;
        while (tall < 96 * scale && quiet.at(x + out[0] * (tall + 22), y + out[1] * (tall + 22)) > 6) tall += 6;
        if (tall < 26 * scale) continue;
        const b: Bow = {
          x,
          y,
          heading: ((side * Math.PI) / 2) + (way < 0 ? Math.PI : 0),
          bend: 0,
          half: between(58, 112) * scale,
          tall: tall * between(0.8, 1),
          deep: radius * 2 + 10,
          out: [out[0], out[1], 0.25],
          speed: SLIDE,
          behind: 0,
          above: () => 1e3,
        };
        // all of the rest of it has to stay behind the same edge
        const along = across ? Math.min(x - x0, x1 - x) : Math.min(y - y0, y1 - y);
        if (along < reachOf(b) + radius * 1.5) continue;
        const score = this.fit(b, 22, false) + tall / 120 + this.news(x, y) * 0.3;
        tried.push({ b, score, card });
      }
    }
    tried.sort((a, b) => b.score - a.score);
    const found: typeof tried = [];
    for (const one of tried) {
      if (found.length === 3 || one.score < 0.4) break;
      const { b } = one;
      if (found.every(({ b: o }) => Math.hypot(o.x - b.x, o.y - b.y) > (o.half + b.half) * 1.3)) found.push(one);
    }
    if (found.length > 0) this.last = { x: found[0].b.x, y: found[0].b.y };
    const look = { radius, soft: 1, grain: 0, shadow: 0 };
    return found.map(({ b, card }) => ({
      shape: bow(b),
      look,
      // it stays with its card when the page scrolls
      moved: () => [cover.card(card), 1],
    }));
  }

  /** [x, y, w, h] around everything that the scenery could be in front of, or null */
  bounds(): [number, number, number, number] | null {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const { x, y, behind, age } of this.arches) {
      if (age < 0) continue;
      for (let i = 0; i < RINGS; i += 3) {
        if (behind[i] === 0) continue;
        x0 = Math.min(x0, x[i]);
        y0 = Math.min(y0, y[i]);
        x1 = Math.max(x1, x[i]);
        y1 = Math.max(y1, y[i]);
      }
    }
    if (x0 > x1) return null;
    const pad = RADIUS + 16;
    return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2];
  }

  /** Tells the scenery where the body touches it, and how it moves. */
  press(body: Body) {
    body.count = 0;
    const most = body.x.length;
    for (const arch of this.arches) {
      if (arch.up < 0.02) continue;
      const { x, y, vx, vy, lift, behind, look } = arch;
      const { radius } = look;
      for (let i = 2; i < RINGS - 2; i += 2) {
        const clear = look.through ? smoothstep(radius * 0.8, radius * 2.4, lift[i]) : behind[i];
        const up = arch.shows(i) * arch.seen * (1 - clear);
        if (up < 0.02 || body.count === most) continue;
        const dx = x[i + 1] - x[i - 1];
        const dy = y[i + 1] - y[i - 1];
        const l = Math.hypot(dx, dy) || 1;
        const k = body.count++;
        body.x[k] = x[i];
        body.y[k] = y[i];
        body.vx[k] = (dx / l) * SLIDE + vx[i];
        body.vy[k] = (dy / l) * SLIDE + vy[i];
        body.half[k] = radius;
        body.up[k] = up;
      }
    }
  }
}
