/*
  One place where its back shows. The body comes up out of whatever hides it,
  bends over and goes back down, like an upside-down U. It slides through that
  shape for a while, then sinks again. Its ends are never up.
*/

import { smoothstep } from "./math";

/** cross-sections along the stretch that can show */
export const RINGS = 60;

/** Where one cross-section is. */
export type Ring = {
  /** px; z comes toward the reader */
  x: number;
  y: number;
  z: number;
  /** px above the surface it comes through */
  lift: number;
  /** 1 where the scenery is in front of it, 0 where it is in front */
  behind: number;
  /** which way its back faces */
  ox: number;
  oy: number;
  oz: number;
  /** the point on the surface below it */
  fx: number;
  fy: number;
};

export const newRing = (): Ring => ({
  x: 0, y: 0, z: 0, lift: 0, behind: 0, ox: 0, oy: 0, oz: 1, fx: 0, fy: 0,
});

/** Places the cross-section at q, -1..1 from its tail end to its head end. */
export type Shape = (q: number, up: number, age: number, ring: Ring) => void;

export type Look = {
  /** half its width, px */
  radius: number;
  /** px over which it melts into the surface, and how ragged that edge is */
  soft: number;
  grain: number;
  /** how much of a shadow it throws on the surface, 0..1 */
  shadow: number;
  /** it lies far below: no more than a blur of it shows */
  deep?: boolean;
  /** it only touches the scenery where it goes through it */
  through?: boolean;
};

/** How far down whatever it belongs to has moved, px, and how visible that is, 0..1. */
export type Moved = () => readonly [number, number];

/** how briskly it comes up, and how much it wavers before it settles */
const SPRING = 3.1;
const DAMP = 0.74;
/** the same when it has to be gone */
const HASTE = 8;

const ring = newRing();

export class Arch {
  readonly x = new Float32Array(RINGS);
  readonly y = new Float32Array(RINGS);
  readonly z = new Float32Array(RINGS);
  /** px/s that each part moves as it rises or sinks */
  readonly vx = new Float32Array(RINGS);
  readonly vy = new Float32Array(RINGS);
  readonly lift = new Float32Array(RINGS);
  readonly behind = new Float32Array(RINGS);
  readonly out = new Float32Array(RINGS * 3);
  readonly floor = new Float32Array(RINGS * 2);
  /** 0 = under, 1 = as far out as it comes */
  up = 0;
  /** how visible the scenery is that it belongs to, 0..1 */
  seen = 1;

  private pace = 0;
  private hurry = false;

  constructor(
    private readonly shape: Shape,
    readonly look: Look,
    /** seconds since it began to come up; negative while it waits */
    public age: number,
    /** seconds it stays */
    private stay: number,
    private readonly moved: Moved,
  ) {}

  get done() {
    return this.age > this.stay && this.up < 0.02;
  }

  /** Goes under now. */
  leave() {
    this.stay = Math.min(this.stay, Math.max(0, this.age));
    this.hurry = true;
  }

  step(dt: number) {
    this.age += dt;
    if (this.age < 0) return;
    const spring = this.hurry ? HASTE : SPRING;
    const goal = this.age < this.stay ? 1 : 0;
    this.pace += ((goal - this.up) * spring * spring - this.pace * 2 * DAMP * spring) * dt;
    this.up = Math.max(0, this.up + this.pace * dt);
    this.lay(dt);
  }

  /** Fully up and still, for readers who prefer no motion. */
  rest() {
    this.up = 1;
    this.age = 1;
    this.lay(0);
  }

  private lay(dt: number) {
    const { x, y, out, floor } = this;
    const [down, seen] = this.moved();
    this.seen = seen;
    // the first time round there is nowhere that it was before
    const pace = dt > 0 && x[0] !== 0 ? 1 / dt : 0;
    for (let i = 0; i < RINGS; i++) {
      this.shape((i / (RINGS - 1)) * 2 - 1, this.up, this.age, ring);
      this.vx[i] = (ring.x - x[i]) * pace;
      this.vy[i] = (ring.y + down - y[i]) * pace;
      x[i] = ring.x;
      y[i] = ring.y + down;
      this.z[i] = ring.z;
      this.lift[i] = ring.lift;
      this.behind[i] = ring.behind;
      out[i * 3] = ring.ox;
      out[i * 3 + 1] = ring.oy;
      out[i * 3 + 2] = ring.oz;
      floor[i * 2] = ring.fx;
      floor[i * 2 + 1] = ring.fy + down;
    }
  }

  /** How far a cross-section is out, 0..1. */
  shows(i: number) {
    const { radius } = this.look;
    return this.age < 0 ? 0 : smoothstep(-radius, radius * 0.6, this.lift[i]);
  }

  /** Where the part at q is once it is fully up, px. */
  place(q: number) {
    this.shape(q, 1, this.age, ring);
    return [ring.x, ring.y + this.moved()[0]] as const;
  }
}
