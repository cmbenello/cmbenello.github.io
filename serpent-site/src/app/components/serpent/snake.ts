/*
  How the serpent moves. The head steers toward quiet spots on the page while
  its heading swings from side to side; the body follows in the head's exact
  track, which is how real snakes slither. The track also remembers where the
  head came up or went under, so the whole body slips through the same place.
*/

import { RINGS, Spine, clamp, lerp, sizeAt, smoothstep } from "./draw";
import type { Wake } from "./wake";

/** px between remembered points of the track */
const STEP = 3;
const TRACK = 320;
const CRUISE = 64;
/** tightest turn, px */
const TURN = 64;
/** how far the heading swings, radians */
const SWING = 0.8;
/** px travelled while the head comes up or goes under */
const RISE = 90;
const TAU = Math.PI * 2;

type Spot = { x: number; y: number };

const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export class Serpent {
  readonly spine = new Spine();
  /** 0..3, eased toward the current page */
  stage = 0;
  /** px of blank space around a spot, so it can keep clear of the text */
  room: (x: number, y: number) => number = () => 99;

  private w = 1;
  private h = 1;
  /** drawn smaller on small screens */
  private scale = 1;
  private page = 0;
  /** the head; starts where the first page is blank */
  private x = 900;
  private y = 700;
  private heading = 0;
  private phase = 0;
  /** 0 = out of sight, 1 = fully up */
  private lift = 0;
  private diving = true;
  /** lying still, for readers who prefer no motion */
  private resting = false;
  /** seconds until it changes its mind about being up */
  private timer = 1.4;
  /** seconds into a dash between pages */
  private dash = 9;
  /** seconds its head has been behind text */
  private lost = 0;
  private goal: Spot = { x: 0, y: 0 };
  private patience = 0;
  /** px swum since it last came up */
  private travelled = 0;

  private readonly px = new Float32Array(TRACK);
  private readonly py = new Float32Array(TRACK);
  private readonly pl = new Float32Array(TRACK);
  private newest = -1;
  private count = 0;
  /** px between the head and the newest remembered point */
  private spare = 0;

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.scale = w < 600 ? 0.72 : 1;
    this.grow(0);
    if (this.x > w || this.y > h) {
      this.count = 0;
      this.timer = 0.5;
    }
  }

  /** true while any part of it can be seen */
  get visible() {
    return this.count > 0;
  }

  /** The page is changing: dash that way, growing as it goes. */
  travel(page: number, dir: 1 | -1) {
    this.page = page;
    const ahead: [number, number] = dir > 0 ? [0.5, 0.95] : [0.05, 0.5];
    const behind: [number, number] = dir > 0 ? [0.1, 0.45] : [0.55, 0.9];
    if (!this.visible) {
      this.surface(this.scout({ x: this.w * 0.65, y: this.h * behind[0] }, 0, ...behind));
    }
    this.goal = this.scout({ x: this.x, y: this.h * (dir > 0 ? 0.7 : 0.3) }, 80, ...ahead);
    this.patience = 6;
    if (this.dash > 0.5) this.dash = 0;
    this.diving = false;
    this.timer = Math.max(this.timer, 10 + Math.random() * 4);
  }

  /** Sets the page without any fuss, e.g. when it is restored on load. */
  settle(page: number) {
    this.page = page;
    this.stage = page;
    this.grow(0);
    this.patience = 0;
    this.resting = false;
  }

  private grow(dt: number) {
    this.stage += clamp(this.page - this.stage, -dt * 0.75, dt * 0.75);
    const size = sizeAt(this.stage);
    this.spine.radius = size.radius * this.scale;
    this.spine.length = size.length * this.scale;
    this.spine.wave = size.wave * this.scale;
    this.spine.hood = smoothstep(2.2, 3, this.stage);
  }

  /** For readers who prefer no motion: lies fully out in a blank spot. */
  rest() {
    const at = this.scout({ x: this.w * 0.75, y: this.h * 0.8 }, 0);
    this.surface({ x: at.x - this.spine.length * 0.35, y: at.y });
    this.goal = { x: at.x + 9999, y: at.y };
    this.heading = 0;
    this.phase = 0.6;
    this.patience = Infinity;
    this.resting = true;
    while (this.travelled < this.spine.length + RISE) this.step(1 / 60);
  }

  /**
   * Moves everything with the scenery while the page scrolls. The nearer it
   * is to the edge the less it is swept along, so it never drops out of sight.
   */
  carry(by: number) {
    const left = by < 0 ? this.y : this.h - this.y;
    const dy = by * clamp((left - 60) / 140, 0, 1);
    this.y += dy;
    for (let i = 0; i < this.py.length; i++) this.py[i] += dy;
  }

  private surface(at: Spot) {
    this.x = at.x;
    this.y = at.y;
    this.nextGoal();
    this.heading = Math.atan2(this.goal.y - at.y, this.goal.x - at.x) + (Math.random() - 0.5) * 0.8;
    this.phase = Math.random() * TAU;
    this.count = 0;
    this.newest = -1;
    this.spare = 0;
    this.travelled = 0;
    this.lift = 0;
    this.diving = false;
    this.timer = 13 + Math.random() * 5;
    this.remember();
  }

  /**
   * Looks for a blank place to go, preferably without passing behind text.
   * @param reach how far away it should ideally be, px
   * @param y0,y1 the band of the frame to look in, 0..1
   */
  private scout(from: Spot, reach: number, y0 = 0, y1 = 1): Spot {
    const pad = Math.min(56, this.w * 0.1);
    let found = from;
    let best = -Infinity;
    for (let i = 0; i < 40; i++) {
      const at = {
        x: lerp(pad, this.w - pad, Math.random()),
        y: lerp(pad, this.h - pad, lerp(y0, y1, Math.random())),
      };
      const room = this.room(at.x, at.y);
      let narrowest = room;
      for (let k = 1; k < 10; k++) {
        narrowest = Math.min(
          narrowest,
          this.room(lerp(from.x, at.x, k / 10), lerp(from.y, at.y, k / 10)),
        );
      }
      const far = Math.abs(Math.hypot(at.x - from.x, at.y - from.y) - reach);
      const score =
        Math.min(1, room / 56) * 1.6 +
        Math.min(1, room / 140) +
        Math.min(1, narrowest / 40) * 1.6 -
        far / 520;
      if (score > best) {
        best = score;
        found = at;
      }
    }
    return found;
  }

  private nextGoal() {
    this.goal = this.scout({ x: this.x, y: this.y }, 340);
    this.patience = 8;
  }

  /** How hard to turn away from text or an edge just ahead, -1..1. */
  private shy() {
    const c = Math.cos(this.heading);
    const n = Math.sin(this.heading);
    const x = this.x + c * 70;
    const y = this.y + n * 70;
    const tight = smoothstep(56, 20, Math.min(this.room(x, y), this.room(this.x, this.y) + 12));
    if (tight === 0) return 0;
    const lean = this.room(x - n * 52, y + c * 52) - this.room(x + n * 52, y - c * 52);
    return clamp(lean / 36, -1, 1) * tight;
  }

  private remember() {
    this.newest = (this.newest + 1) % TRACK;
    this.px[this.newest] = this.x;
    this.py[this.newest] = this.y;
    this.pl[this.newest] = this.lift;
    this.count = Math.min(TRACK, this.count + 1);
  }

  /** [x, y, w, h] around everything there is to draw */
  bounds(): [number, number, number, number] {
    const { x, y, radius } = this.spine;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < RINGS; i++) {
      x0 = Math.min(x0, x[i]);
      y0 = Math.min(y0, y[i]);
      x1 = Math.max(x1, x[i]);
      y1 = Math.max(y1, y[i]);
    }
    const pad = radius * 3 + 4;
    return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2];
  }

  /**
   * Tells the star field where the body is.
   * @param down how far the field has drifted up under it, px
   */
  press(wake: Wake, down: number) {
    const { spine } = this;
    const { x, y, tx, ty, open, half, radius } = spine;
    wake.radius = radius;
    wake.samples = [];
    if (!this.visible) return;
    for (let d = 0; d < spine.length; d += radius * 2) {
      const i = Math.round(spine.ringAt(d));
      const w = open[i] * (d === 0 ? 1 : Math.min(1, half[i] / radius));
      wake.samples.push({ x: x[i], y: y[i] + down, tngX: tx[i], tngY: ty[i], w });
    }
  }

  step(dt: number) {
    const { spine } = this;
    this.grow(dt);
    this.timer -= dt;
    if (!this.visible) {
      if (this.timer > 0) return;
      this.surface(this.scout({ x: this.x, y: this.y }, 340));
    }
    // stuck behind the text once the page has settled: time to go
    this.lost = this.dash > 1.6 && this.room(this.x, this.y) < 10 ? this.lost + dt : 0;
    if (!this.resting && (this.timer <= 0 || this.lost > 1.2)) this.diving = true;

    // speed: an easy drift with slow surges, or a quick dash between pages
    this.dash += dt;
    const burst = (this.dash / 0.26) * Math.exp(1 - this.dash / 0.26);
    const surge = 0.92 + 0.16 * Math.sin(this.travelled * 0.014);
    const speed = CRUISE * surge * (1 + this.stage * 0.06) + (burst > 0.001 ? 760 * burst : 0);

    this.patience -= dt;
    const near = Math.hypot(this.goal.x - this.x, this.goal.y - this.y) < 60;
    if (near || this.patience <= 0) this.nextGoal();

    const shy = this.shy();
    // walk the track in small steps so fast frames still leave a smooth curve
    let left = Math.min(speed * dt, 90);
    while (left > 0) {
      const ds = Math.min(left, STEP - this.spare);
      left -= ds;
      const want = Math.atan2(this.goal.y - this.y, this.goal.x - this.x);
      const turn = wrap(want - this.heading) * (1 - 0.7 * Math.abs(shy)) + shy * 1.2;
      this.heading += clamp(turn * 0.03 * ds, -ds / TURN, ds / TURN);
      this.phase += (ds / spine.wave) * TAU;
      const swing = SWING * lerp(1, 0.72, clamp(burst, 0, 1));
      const a = this.heading + swing * Math.cos(this.phase);
      this.x += Math.cos(a) * ds;
      this.y += Math.sin(a) * ds;
      this.travelled += ds;
      this.spare += ds;
      this.lift = clamp(this.lift + (this.diving ? -ds : ds) / RISE, 0, 1);
      if (this.spare >= STEP - 1e-6) {
        this.remember();
        this.spare = 0;
      }
    }

    this.lay();
  }

  /** Places the body along the remembered track. */
  private lay() {
    const { spine, px, py, pl, newest, count, spare } = this;
    let seen = false;
    const at = (d: number, i: number) => {
      const k = (d - spare) / STEP;
      if (k < 0) {
        const f = d / Math.max(spare, 1e-6);
        spine.x[i] = lerp(this.x, px[newest], f);
        spine.y[i] = lerp(this.y, py[newest], f);
        return lerp(this.lift, pl[newest], f);
      }
      const j = Math.floor(k);
      if (j >= count - 1) {
        const o = (newest - count + 1 + TRACK * 2) % TRACK;
        spine.x[i] = px[o];
        spine.y[i] = py[o];
        return 0;
      }
      const a = (newest - j + TRACK * 2) % TRACK;
      const b = (newest - j - 1 + TRACK * 2) % TRACK;
      const f = k - j;
      spine.x[i] = lerp(px[a], px[b], f);
      spine.y[i] = lerp(py[a], py[b], f);
      return lerp(pl[a], pl[b], f);
    };
    for (let i = 0; i < RINGS; i++) {
      spine.open[i] = smoothstep(0, 1, at(spine.at(i), i));
      if (spine.open[i] > 0.01) seen = true;
    }

    // the skull doesn't bend: straighten the first few rings from the neck
    const neck = Math.ceil(spine.ringAt(5 * spine.radius));
    const nx = spine.x[neck];
    const ny = spine.y[neck];
    const hx = spine.x[0] - nx;
    const hy = spine.y[0] - ny;
    const l = Math.hypot(hx, hy);
    if (l > 1e-3) {
      const reach = spine.at(neck);
      for (let i = 0; i < neck; i++) {
        const k = (reach - spine.at(i)) / l;
        const blend = smoothstep(neck, neck * 0.5, i);
        spine.x[i] = lerp(spine.x[i], nx + hx * k, blend);
        spine.y[i] = lerp(spine.y[i], ny + hy * k, blend);
      }
    }
    spine.finish();

    // gone: wait a while, then come up somewhere else
    if (!seen && this.diving && this.lift <= 0) {
      this.count = 0;
      this.timer = 1.8 + Math.random() * 1.6;
    }
  }
}
