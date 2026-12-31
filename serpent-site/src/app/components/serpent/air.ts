/*
  The air the serpent comes up through: a small, coarse fluid simulation. The
  body pushes it aside, drags it along and leaves eddies behind. Whatever is
  loose on the pages (stars, clouds, mist, wind) goes where the air takes it,
  then settles back.
*/

import type { Body } from "./body";

/** px between grid points */
export const CELL = 18;
/** grid points beyond each edge of the frame */
export const PAD = 2;

/** seconds for the air to calm down, and for what it moved to settle back */
const CALM = 1.3;
const SETTLE = 2.2;
/** how far the body is felt, in half-widths */
const REACH = 2.8;
/** how much of its volume it pushes aside; more than real, so it can be seen */
const PUSH = 2.1;
/** and how much of that room the air fills again once it has passed */
const CLOSE = 0.4;
/** how fast it can make room, or fill it: this share of it per second, so that
    nothing bursts apart where the body breaks through */
const EASE = 0.9;
/** how much of its speed its skin gives to the air beside it */
const SKIN = 0.42;
/** it stirs no harder than this, px/s, even when it breaks through */
const BRISK = 130;
/** keeps eddies from being smoothed away by the coarse grid */
const CURL = 5;
const SWEEPS = 14;

export class Air {
  cols = 1;
  rows = 1;
  /**
   * Four numbers per grid point: how far what is there would have to go to
   * get back to its place (x, y in px), then the air's velocity (x, y in px/s).
   */
  field = new Float32Array(4);

  private n = 1;
  private u = new Float32Array(1);
  private v = new Float32Array(1);
  private gx = new Float32Array(1);
  private gy = new Float32Array(1);
  private a = new Float32Array(1);
  private b = new Float32Array(1);
  private p = new Float32Array(1);
  private q = new Float32Array(1);
  /** how much of each cell the body fills, now and a step ago */
  private full = new Float32Array(1);
  private was = new Float32Array(1);
  private weight = new Float32Array(1);

  resize(w: number, h: number) {
    const cols = Math.ceil(w / CELL) + PAD * 2;
    const rows = Math.ceil(h / CELL) + PAD * 2;
    if (cols === this.cols && rows === this.rows) return;
    this.cols = cols;
    this.rows = rows;
    const n = (this.n = cols * rows);
    this.field = new Float32Array(n * 4);
    this.u = new Float32Array(n);
    this.v = new Float32Array(n);
    this.gx = new Float32Array(n);
    this.gy = new Float32Array(n);
    this.a = new Float32Array(n);
    this.b = new Float32Array(n);
    this.p = new Float32Array(n);
    this.q = new Float32Array(n);
    this.full = new Float32Array(n);
    this.was = new Float32Array(n);
    this.weight = new Float32Array(n);
  }

  /** @param slide px the scenery itself moved down since the last step */
  step(dt: number, body: Body, slide: number) {
    this.drag(dt, body, slide);
    this.curl(dt);
    this.flow(dt, slide);
    this.settle(dt);
    this.carry(dt, slide);
  }

  /** Finds the cells the body fills, and pulls their air along with it. */
  private drag(dt: number, body: Body, slide: number) {
    const { cols, rows, n, u, v, a, b, weight } = this;
    // last step's body moved along with the scenery, so compare it there
    if (slide !== 0) {
      this.sample(this.full, this.was, 0, slide);
    } else {
      const spare = this.was;
      this.was = this.full;
      this.full = spare;
    }
    const { full } = this;
    full.fill(0);
    weight.fill(0);
    a.fill(0);
    b.fill(0);
    for (let k = 0; k < body.count; k++) {
      if (body.up[k] < 0.01) continue;
      const calm = Math.min(1, BRISK / (Math.hypot(body.vx[k], body.vy[k]) + 1e-3));
      const reach = Math.max((body.half[k] * REACH) / CELL, 1.1);
      const cx = body.x[k] / CELL + PAD - 0.5;
      const cy = body.y[k] / CELL + PAD - 0.5;
      const i1 = Math.min(cols - 1, Math.floor(cx + reach));
      const j1 = Math.min(rows - 1, Math.floor(cy + reach));
      for (let j = Math.max(0, Math.ceil(cy - reach)); j <= j1; j++) {
        for (let i = Math.max(0, Math.ceil(cx - reach)); i <= i1; i++) {
          const d2 = ((i - cx) * (i - cx) + (j - cy) * (j - cy)) / (reach * reach);
          if (d2 >= 1) continue;
          const w = (1 - d2) * (1 - d2) * body.up[k];
          const c = j * cols + i;
          if (w > full[c]) full[c] = w;
          weight[c] += w;
          a[c] += w * body.vx[k] * calm;
          b[c] += w * body.vy[k] * calm;
        }
      }
    }
    const { was } = this;
    for (let c = 0; c < n; c++) {
      full[c] = Math.min(was[c] + EASE * dt, Math.max(was[c] - EASE * dt, full[c]));
      if (weight[c] === 0) continue;
      const share = 1 - Math.exp(-dt * 16 * full[c]);
      u[c] += ((a[c] / weight[c]) * SKIN - u[c]) * share;
      v[c] += ((b[c] / weight[c]) * SKIN - v[c]) * share;
    }
  }

  /** Vorticity confinement: spins eddies back up. */
  private curl(dt: number) {
    const { cols, rows, u, v, q } = this;
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const c = j * cols + i;
        q[c] = (v[c + 1] - v[c - 1] - u[c + cols] + u[c - cols]) * 0.5;
      }
    }
    const k = CURL * dt;
    for (let j = 2; j < rows - 2; j++) {
      for (let i = 2; i < cols - 2; i++) {
        const c = j * cols + i;
        const nx = Math.abs(q[c + 1]) - Math.abs(q[c - 1]);
        const ny = Math.abs(q[c + cols]) - Math.abs(q[c - cols]);
        const l = Math.sqrt(nx * nx + ny * ny) + 1e-3;
        u[c] += (ny / l) * q[c] * k;
        v[c] -= (nx / l) * q[c] * k;
      }
    }
  }

  /** The air carries itself along, and makes way for the body. */
  private flow(dt: number, slide: number) {
    const { cols, rows, p, q, full, was } = this;
    this.advect(this.u, this.v, this.a, this.b, dt, slide);
    [this.u, this.a] = [this.a, this.u];
    [this.v, this.b] = [this.b, this.v];
    const { u, v } = this;

    // air must leave where the body arrives and close in where it has gone
    const make = (PUSH / dt) * CELL * CELL;
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const c = j * cols + i;
        const spread = (u[c + 1] - u[c - 1] + v[c + cols] - v[c - cols]) * 0.5 * CELL;
        const fuller = full[c] - was[c];
        q[c] = spread - fuller * (fuller > 0 ? make : make * CLOSE);
      }
    }
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
      for (let j = 1; j < rows - 1; j++) {
        for (let i = 1; i < cols - 1; i++) {
          const c = j * cols + i;
          const want = (p[c - 1] + p[c + 1] + p[c - cols] + p[c + cols] - q[c]) * 0.25;
          p[c] += (want - p[c]) * 1.6;
        }
      }
    }
    const g = 0.5 / CELL;
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < cols - 1; i++) {
        const c = j * cols + i;
        u[c] -= (p[c + 1] - p[c - 1]) * g;
        v[c] -= (p[c + cols] - p[c - cols]) * g;
      }
    }
  }

  private settle(dt: number) {
    const calm = Math.exp(-dt / CALM);
    for (let c = 0; c < this.n; c++) {
      this.u[c] *= calm;
      this.v[c] *= calm;
    }
  }

  /** Moves everything loose with the air, then lets it drift back a little. */
  private carry(dt: number, slide: number) {
    const { n, u, v, field } = this;
    this.advect(this.gx, this.gy, this.a, this.b, dt, slide);
    [this.gx, this.a] = [this.a, this.gx];
    [this.gy, this.b] = [this.b, this.gy];
    const { gx, gy, full } = this;
    for (let c = 0; c < n; c++) {
      // nothing closes in on the body before it has gone by
      const free = Math.max(0, 1 - full[c] * 2.2);
      const back = 1 - (dt / SETTLE) * free * free;
      gx[c] = (gx[c] - u[c] * dt) * back;
      gy[c] = (gy[c] - v[c] * dt) * back;
      field[c * 4] = gx[c];
      field[c * 4 + 1] = gy[c];
      field[c * 4 + 2] = u[c];
      field[c * 4 + 3] = v[c];
    }
  }

  /** Looks upstream: what was at each point is what the air brought there. */
  private advect(
    x: Float32Array,
    y: Float32Array,
    toX: Float32Array,
    toY: Float32Array,
    dt: number,
    slide: number,
  ) {
    const { cols, rows, u, v } = this;
    const k = dt / CELL;
    const s = slide / CELL;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const c = j * cols + i;
        const fx = Math.min(cols - 1.001, Math.max(0, i - u[c] * k));
        const fy = Math.min(rows - 1.001, Math.max(0, j - v[c] * k - s));
        const i0 = fx | 0;
        const j0 = fy | 0;
        const tx = fx - i0;
        const ty = fy - j0;
        const o = j0 * cols + i0;
        const w00 = (1 - tx) * (1 - ty);
        const w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;
        toX[c] = x[o] * w00 + x[o + 1] * w10 + x[o + cols] * w01 + x[o + cols + 1] * w11;
        toY[c] = y[o] * w00 + y[o + 1] * w10 + y[o + cols] * w01 + y[o + cols + 1] * w11;
      }
    }
  }

  /** Copies a field shifted by dx, dy px. */
  private sample(from: Float32Array, to: Float32Array, dx: number, dy: number) {
    const { cols, rows } = this;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const fx = Math.min(cols - 1.001, Math.max(0, i - dx / CELL));
        const fy = Math.min(rows - 1.001, Math.max(0, j - dy / CELL));
        const i0 = fx | 0;
        const j0 = fy | 0;
        const tx = fx - i0;
        const ty = fy - j0;
        const o = j0 * cols + i0;
        to[j * cols + i] =
          (from[o] * (1 - tx) + from[o + 1] * tx) * (1 - ty) +
          (from[o + cols] * (1 - tx) + from[o + cols + 1] * tx) * ty;
      }
    }
  }
}
