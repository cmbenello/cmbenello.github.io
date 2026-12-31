/*
  How the creature moves. The head makes its way from one quiet spot on the page
  to another while its heading swings from side to side; the body follows in the head's track,
  with a slow wave running down it, as swimmers have. The track also remembers
  where the head came up or went under, so the whole body slips through the
  same place. Where there is something to hide behind it threads its way
  through: it goes under behind one thing and comes out from behind another,
  often before its tail has followed.
*/

import type { Body } from "./body";
import { DRIFT } from "./descent";
import { Hair } from "./hair";
import type { Quiet, Spot } from "./quiet";
import { RINGS, Spine, clamp, grown, lerp, sizeAt, smoothstep } from "./spine";

/** px between remembered points of the track */
const STEP = 3;
const TRACK = 360;
const CRUISE = 66;
/** how far along its way it looks, px */
const AHEAD = 84;
/** tightest turn, px */
const TURN = 48;
/** how far the heading swings, radians */
const SWING = 0.8;
/** px travelled while the head comes up or goes under */
const RISE = 90;
/** the wave that runs down the body: px to each side, and radians per second */
const SWAY = 6;
const SWAY_RATE = 1.7;
/** how much of a path is best spent behind something */
const WEAVE = 0.4;
/** px it may spend there at a time; longer and it is missed */
const SLIP = 150;
/** px to where it comes up again after going under */
const DIVE = 260;
const TAU = Math.PI * 2;
/** how much of a dragon's face it has, by page */
const FACE = [0, 0.45, 0.9, 1] as const;

const last = (way: readonly Spot[]) => way[way.length - 1];
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

export class Serpent {
  readonly spine = new Spine();
  readonly hair = new Hair();
  /** 0..3, eased toward the current page */
  stage = 0;
  /** how well the scenery in front of it hides a spot, 0..1 */
  cover: (x: number, y: number) => number = () => 0;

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
  /** below everything, on its way to where it will come up */
  private under = false;
  /** on its way to somewhere it can slip out of sight */
  private leaving = false;
  /** lying still, for readers who prefer no motion */
  private resting = false;
  /** seconds until it changes its mind about being up */
  private timer = 2.4;
  /** seconds into a dash between pages */
  private dash = 9;
  /** seconds its head has been behind text, or out of sight */
  private lost = 0;
  private dark = 0;
  /** the way to where it is going, and how much of it is done */
  private route: Spot[] = [];
  private leg = 0;
  /** seconds until it looks for somewhere else to go */
  private patience = 0;
  /** px swum since it last came up */
  private travelled = 0;
  /** seconds */
  private age = 0;

  private readonly px = new Float32Array(TRACK);
  private readonly py = new Float32Array(TRACK);
  private readonly pl = new Float32Array(TRACK);
  private newest = -1;
  private count = 0;
  /** px between the head and the newest remembered point */
  private spare = 0;

  constructor(
    /** the blank parts of the page, so it can keep clear of the text */
    private readonly quiet: Quiet,
  ) {}

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.scale = w < 600 ? 0.72 : 1;
    this.grow(0);
    if (this.x > w || this.y > h) {
      this.x = Math.min(this.x, w);
      this.y = Math.min(this.y, h);
      if (this.visible) {
        this.count = 0;
        this.timer = 0.5;
      }
    }
  }

  /** on a phone there is no way round the text, only behind it */
  private get crowded() {
    return this.w < 600;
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
      this.surface(last(this.scout({ x: this.w * 0.65, y: this.h * behind[0] }, 0, ...behind)));
    }
    let goal = last(this.scout({ x: this.x, y: this.h * (dir > 0 ? 0.7 : 0.3) }, 80, ...ahead));
    if (this.quiet.at(goal.x, goal.y) < 40) {
      // little space there: look all over, from where the drifting page will leave it
      const y = clamp(this.y - dir * DRIFT * this.h, 60, this.h - 60);
      goal = last(this.scout({ x: this.x, y }, 260));
    }
    // straight there, and once the page has settled it finds its way from where it is
    this.follow([goal], 1);
    if (this.dash > 0.5) this.dash = 0;
    this.rise();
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
    this.spine.face = grown(this.stage, FACE);
  }

  /** For readers who prefer no motion: lies fully out, where the most of it can be seen. */
  rest() {
    // its bends make it this much shorter from end to end
    const long = this.spine.length * 0.85;
    let at: Spot = { x: this.w * 0.6, y: this.h * 0.8 };
    let best = -Infinity;
    for (let i = 0; i < 240; i++) {
      const spot = this.anywhere(0, 1);
      let seen = 0;
      for (let k = 0; k <= 12; k++) {
        const x = spot.x + (k / 12 - 0.5) * long;
        seen += clamp(this.quiet.at(x, spot.y) / 40, -1, 1) * (1 - 0.8 * this.cover(x, spot.y));
      }
      if (seen > best) {
        best = seen;
        at = spot;
      }
    }
    this.surface({ x: at.x - long / 2 - RISE * 0.85, y: at.y });
    this.follow([{ x: at.x + 9999, y: at.y }], Infinity);
    this.heading = 0;
    this.phase = 0.6;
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
    this.hair.carry(dy);
  }

  private surface(at: Spot) {
    this.x = at.x;
    this.y = at.y;
    this.wander();
    const goal = this.aim();
    this.heading = Math.atan2(goal.y - at.y, goal.x - at.x) + (Math.random() - 0.5) * 0.8;
    this.phase = Math.random() * TAU;
    this.count = 0;
    this.newest = -1;
    this.spare = 0;
    this.travelled = 0;
    this.lift = 0;
    this.hair.settle();
    this.rise();
    this.remember();
  }

  /** Comes up from wherever it is. */
  private rise() {
    this.diving = false;
    this.under = false;
    this.leaving = false;
    this.timer = 15 + Math.random() * 6;
  }

  /** How well a spot hides the whole head, 0..1. */
  private hides({ x, y }: Spot) {
    const r = 34 * this.scale;
    return Math.min(
      this.cover(x, y),
      this.cover(x - r, y),
      this.cover(x + r, y),
      this.cover(x, y - r * 0.8),
      this.cover(x, y + r * 0.8),
    );
  }

  /** px of blank space just around a spot. */
  private outlet({ x, y }: Spot) {
    const r = 110 * this.scale;
    return Math.max(
      this.quiet.at(x - r, y),
      this.quiet.at(x + r, y),
      this.quiet.at(x, y - r),
      this.quiet.at(x, y + r),
    );
  }

  private anywhere(y0: number, y1: number): Spot {
    const pad = Math.min(56, this.w * 0.1);
    return {
      x: lerp(pad, this.w - pad, Math.random()),
      y: lerp(pad, this.h - pad, lerp(y0, y1, Math.random())),
    };
  }

  /** A blank spot if there are any, which there may be few of. */
  private somewhere(y0: number, y1: number): Spot {
    let at = this.anywhere(y0, y1);
    for (let i = 0; i < 6 && this.quiet.at(at.x, at.y) < 36; i++) at = this.anywhere(y0, y1);
    return at;
  }

  /**
   * Looks for a blank place to go, by a way that leads behind some of the
   * scenery if there is any, but neither behind it for long nor behind text.
   * @param reach how long the way should ideally be, px
   * @param y0,y1 the band of the frame to look in, 0..1
   */
  private scout(from: Spot, reach: number, y0 = 0, y1 = 1): Spot[] {
    const { quiet } = this;
    let found = [from];
    let best = -Infinity;
    // once behind something, the short way out
    const weave = this.cover(from.x, from.y) > 0.6 ? 0.1 : WEAVE;
    quiet.explore(from);
    for (let i = 0; i < 32; i++) {
      const at = this.somewhere(y0, y1);
      const room = quiet.at(at.x, at.y);
      const way = quiet.way(at);
      let far = 0;
      for (let k = 1; k < way.length; k++) {
        far += Math.hypot(way[k].x - way[k - 1].x, way[k].y - way[k - 1].y);
      }
      let shade = 0;
      let text = 0;
      for (let k = 1; k <= 8; k++) {
        const { x, y } = way[Math.round(((way.length - 1) * k) / 8)];
        const hidden = this.cover(x, y);
        shade += hidden / 8;
        if (quiet.at(x, y) < 12) text += (1 - hidden) / 8;
      }
      // rather onward than back the way it came
      const { x, y } = way[Math.min(way.length - 1, 7)];
      const back = this.visible ? 1 - Math.cos(Math.atan2(y - from.y, x - from.x) - this.heading) : 0;
      const score =
        Math.min(1, room / 56) * 1.6 +
        Math.min(1, room / 140) +
        Math.max(0, 1 - Math.abs(shade - weave) / WEAVE) * 1.1 -
        this.cover(at.x, at.y) * 0.7 -
        Math.max(0, shade * far - SLIP) / 120 -
        text * (this.crowded ? 0.5 : 2.5) -
        back * 0.6 -
        Math.abs(far - reach) / 520;
      if (score > best) {
        best = score;
        found = way;
      }
    }
    return found;
  }

  /** Looks for something to hide behind, close to blank space, or gives up. */
  private hideout(from: Spot, reach: number): Spot | null {
    let found: Spot | null = null;
    let best = -Infinity;
    for (let i = 0; i < 70; i++) {
      const at = this.anywhere(0, 1);
      const hidden = this.hides(at);
      if (hidden < 0.6) continue;
      const score =
        hidden +
        Math.min(1, this.quiet.at(at.x, at.y) / 60) * 2 +
        Math.min(1, this.outlet(at) / 44) * 1.5 -
        Math.abs(Math.hypot(at.x - from.x, at.y - from.y) - reach) / 380;
      if (score > best) {
        best = score;
        found = at;
      }
    }
    return found;
  }

  private follow(route: Spot[], patience: number) {
    this.route = route;
    this.leg = 0;
    this.patience = patience;
  }

  private wander(reach = 340) {
    this.follow(this.scout({ x: this.x, y: this.y }, reach), 8);
  }

  /** The point to steer for: some way further along its route. */
  private aim(): Spot {
    const { route } = this;
    while (
      this.leg < route.length - 1 &&
      Math.hypot(route[this.leg].x - this.x, route[this.leg].y - this.y) < AHEAD
    ) {
      this.leg++;
    }
    return route[this.leg];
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
    const take = (xs: Float32Array, ys: Float32Array, pad: number) => {
      for (let i = 0; i < xs.length; i++) {
        x0 = Math.min(x0, xs[i] - pad);
        y0 = Math.min(y0, ys[i] - pad);
        x1 = Math.max(x1, xs[i] + pad);
        y1 = Math.max(y1, ys[i] + pad);
      }
    };
    take(x, y, radius * lerp(3, 7.5, smoothstep(0, 1, this.stage)) + 4);
    for (const strand of this.hair.strands) if (strand.length > 1) take(strand.x, strand.y, 6);
    return [x0, y0, x1 - x0, y1 - y0];
  }

  /**
   * Tells the scenery where the body is and how it moves.
   * @param slide px the scenery itself has just moved down
   */
  press(body: Body, dt: number, slide: number) {
    const { spine } = this;
    const { x, y, open, half, radius } = spine;
    const known = this.visible ? body.count : 0;
    body.count = 0;
    if (!this.visible) return;
    const most = body.x.length;
    const gap = Math.max(radius * 1.1, spine.length / (most - 1));
    for (let d = 0, k = 0; d < spine.length && k < most; d += gap, k++) {
      const i = Math.min(RINGS - 1, Math.round(spine.ringAt(d)));
      const fresh = k >= known || dt <= 0;
      body.vx[k] = fresh ? 0 : (x[i] - body.x[k]) / dt;
      body.vy[k] = fresh ? 0 : (y[i] - body.y[k] - slide) / dt;
      body.x[k] = x[i];
      body.y[k] = y[i];
      body.half[k] = half[i];
      body.up[k] = open[i];
      body.count = k + 1;
    }
  }

  step(dt: number) {
    const { spine } = this;
    this.age += dt;
    this.grow(dt);
    this.timer -= dt;
    const here = { x: this.x, y: this.y };
    if (!this.visible) {
      if (this.timer > 0) return;
      this.surface(this.hideout(here, DIVE) ?? last(this.scout(here, 340)));
    }
    this.dash += dt;
    this.patience -= dt;

    if (this.diving && !this.under && this.lift <= 0) {
      // comes out from behind something else, if there is anything
      const exit = this.hideout(here, DIVE);
      if (exit) {
        this.under = true;
        this.follow([exit], 6);
      }
    } else if (!this.resting && !this.diving) {
      // stuck behind the text once the page has settled: time to go
      const hidden = this.cover(this.x, this.y) > 0.6;
      const behind = !hidden && this.quiet.at(this.x, this.y) < 10 && !this.crowded;
      this.lost = this.dash > 1.6 && behind ? this.lost + dt : 0;
      this.dark = hidden ? this.dark + dt : 0;
      if (this.lost > 1.2) this.diving = true;
      else if (this.leaving) this.diving = this.hides(here) > 0.7 || this.patience <= 0;
      else if (this.timer <= 0) {
        const den = this.hideout(here, 120);
        this.leaving = den !== null;
        this.diving = den === null;
        if (den) {
          this.quiet.explore(here);
          this.follow(this.quiet.way(den), 7);
        }
      } else if (this.dark > 1) {
        // out of sight long enough
        this.wander(120);
        this.dark = -5;
      }
    }
    const goal = last(this.route);
    const near = Math.hypot(goal.x - this.x, goal.y - this.y) < (this.under ? 24 : 60);
    if (!this.leaving && (near || this.patience <= 0)) {
      if (this.under) this.rise();
      this.wander();
    }

    // speed: an easy drift with slow surges, or a quick dash between pages
    const burst = (this.dash / 0.26) * Math.exp(1 - this.dash / 0.26);
    const surge = 0.92 + 0.16 * Math.sin(this.travelled * 0.014);
    const speed =
      CRUISE * surge * (1 + this.stage * 0.08) * (this.under ? 1.8 : 1) +
      (burst > 0.001 ? 760 * burst : 0);

    const aim = this.aim();
    const turning = this.under ? TURN / 2 : TURN;
    // walk the track in small steps so fast frames still leave a smooth curve
    let left = Math.min(speed * dt, 90);
    while (left > 0) {
      const ds = Math.min(left, STEP - this.spare);
      left -= ds;
      const turn = wrap(Math.atan2(aim.y - this.y, aim.x - this.x) - this.heading);
      const hard = clamp(turn * 0.03 * turning, -1, 1);
      this.heading += (hard * ds) / turning;
      this.phase += (ds / spine.wave) * TAU;
      // it swings less when it dashes, or has to turn hard
      const swing = SWING * lerp(1, 0.72, clamp(burst, 0, 1)) * (1 - 0.45 * hard * hard);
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
    this.hair.step(spine, this.stage, dt, this.age);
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

    // the slow wave, growing toward the tail
    const { x, y } = spine;
    const k = TAU / spine.wave;
    const sway = SWAY * this.scale * (1 + this.stage * 0.15);
    let ax = x[0];
    let ay = y[0];
    for (let i = 1; i < RINGS - 1; i++) {
      const d = spine.at(i);
      const dx = ax - x[i + 1];
      const dy = ay - y[i + 1];
      const l = Math.hypot(dx, dy) || 1;
      ax = x[i];
      ay = y[i];
      const by =
        sway *
        smoothstep(4 * spine.radius, spine.length * 0.7, d) *
        Math.sin(k * (this.travelled - d) + SWAY_RATE * this.age);
      x[i] += (-dy / l) * by;
      y[i] += (dx / l) * by;
    }
    x[RINGS - 1] += x[RINGS - 2] - ax;
    y[RINGS - 1] += y[RINGS - 2] - ay;

    // the skull doesn't bend: straighten the first few rings from the neck
    const neck = Math.ceil(spine.ringAt(5 * spine.radius));
    const nx = x[neck];
    const ny = y[neck];
    const hx = x[0] - nx;
    const hy = y[0] - ny;
    const l = Math.hypot(hx, hy);
    if (l > 1e-3) {
      const reach = spine.at(neck);
      for (let i = 0; i < neck; i++) {
        const f = (reach - spine.at(i)) / l;
        const blend = smoothstep(neck, neck * 0.5, i);
        x[i] = lerp(x[i], nx + hx * f, blend);
        y[i] = lerp(y[i], ny + hy * f, blend);
      }
    }
    spine.finish();

    // gone: wait a while, then come up somewhere else
    if (!seen && this.diving && this.lift <= 0) {
      this.count = 0;
      this.timer = 1.6 + Math.random() * 1.4;
    }
  }
}
