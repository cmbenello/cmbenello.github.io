/*
  The drawn plates (clouds and peaks) as one stack of pictures on the GPU.
  Each keeps two things: where its ink is, and which part of it is solid, so
  that something behind it can be hidden.
*/

import { newProgram, layout, unit, type GL, type Program, type View } from "./gl";
import { clamp } from "./math";

export type PlateSource = { src: string; peak: boolean };

/** What the page needs to know about a plate. */
export type Plate = {
  aspect: number;
  /** how solid it is, in a coarse grid of MASK x MASK */
  mask: Uint8ClampedArray;
  /** the box around the thick of it, without wisps and tails, -1..1 */
  core: Box;
};
type Box = { x0: number; y0: number; x1: number; y1: number };

/** One use of a plate. */
export type Print = {
  plate: number;
  /** its middle, px */
  x: number;
  y: number;
  /** half its width and height, px; a negative width mirrors it */
  halfW: number;
  halfH: number;
  /** radians */
  tilt: number;
  /** strength of its lines, and of the wash between them */
  line: number;
  wash: number;
  /** how readily the air bends it, 0 for solid things */
  give: number;
  /** how well it hides what is behind it, 0..1 */
  hide: number;
};

const SIZE = 1024;
const MASK = 48;

const BAKE_VERTEX = `
in vec2 aCorner;
out vec2 vUv;
void main() {
  vUv = aCorner;
  gl_Position = vec4(aCorner * 2. - 1., 0., 1.);
}`;

const BAKE = `
in vec2 vUv;
uniform sampler2D uPicture; // the picture
uniform sampler2D uVeil;    // for a peak, how high it stands in each column
uniform float uPeak;
out vec4 baked;
void main() {
  vec4 raw = texture(uPicture, vUv);
  if (uPeak > .5) {
    // peaks are lines only: everything under the ridge is rock, down to the
    // foot, where it melts away
    float ridge = texture(uVeil, vec2(vUv.x, .5)).r;
    float rock = smoothstep(ridge - .004, ridge + .004, vUv.y) * step(ridge, .995);
    baked = vec4(raw.a, max(raw.a, rock) * smoothstep(1., .72, vUv.y), 0., 1.);
  } else {
    float lum = dot(raw.rgb, vec3(1. / 3.));
    baked = vec4(raw.a * pow(1. - lum, 1.35), raw.a, 0., 1.);
  }
}`;

const VERTEX = `
in vec2 aCorner;
in vec4 aBox;   // middle, half extents
in vec4 aLook;  // plate, wash, line, tilt
in vec2 aFeel;  // give, hide
out vec2 vAt;
flat out vec4 vBox, vLook;
flat out vec2 vTurn, vFeel;

void main() {
  vBox = aBox;
  vLook = aLook;
  vFeel = aFeel;
  vTurn = vec2(cos(aLook.w), sin(aLook.w));
  // room for the air to pull it out of shape
  vec2 p = (aCorner * 2. - 1.) * (abs(aBox.zw) + 36. * aFeel.x);
  vAt = aBox.xy + vec2(p.x * vTurn.x - p.y * vTurn.y, p.x * vTurn.y + p.y * vTurn.x);
  vAt.y += uScene.x;
  gl_Position = place(vAt);
}`;

const FRAGMENT = `
in vec2 vAt;
flat in vec4 vBox, vLook;
flat in vec2 vTurn, vFeel;
uniform sampler2DArray uPlates;
uniform vec3 uInk;
uniform float uHiding, uTop;
out vec4 ink;

void main() {
  vec2 p = vAt;
  if (vFeel.x > 0.) {
    // it bends a little, and no further
    vec2 pull = airSmooth(vAt).xy * vFeel.x;
    p += pull * (12. / (12. + length(pull)));
  }
  p -= vBox.xy + vec2(0., uScene.x);
  p = vec2(p.x * vTurn.x + p.y * vTurn.y, p.y * vTurn.x - p.x * vTurn.y);
  vec2 uv = p / vBox.zw * .5 + .5;
  vec2 plate = texture(uPlates, vec3(uv, vLook.x)).rg;
  vec2 within = step(abs(uv - .5), vec2(.5));
  plate *= within.x * within.y;
  float y = vAt.y - uScene.x;
  float seen = feather(y) * step(uTop, y);
  if (uHiding > .5) {
    ink = vec4(1., 0., 0., 1.) * smoothstep(.25, .75, plate.g) * vFeel.y * seen;
    return;
  }
  float a = (vLook.y * (plate.g - plate.r) + vLook.z * plate.r) * seen;
  ink = vec4(uInk * a, a);
}`;

const PARTS = [["aBox", 4], ["aLook", 4], ["aFeel", 2]] as const;
const FLOATS = 10;

/** Finds how high a peak stands in each column of its picture, 0 = top. */
const ridgeOf = (img: HTMLImageElement) => {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  const raw = new Float32Array(w).fill(1);
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h && data[(y * w + x) * 4 + 3] < 110) y++;
    raw[x] = y / h;
  }
  // bridge small gaps in the line
  const ridge = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    let left = 1;
    let right = 1;
    for (let k = 0; k <= 5; k++) {
      left = Math.min(left, raw[Math.max(0, x - k)]);
      right = Math.min(right, raw[Math.min(w - 1, x + k)]);
    }
    ridge[x] = Math.max(left, right);
  }
  return ridge;
};

const maskOf = (img: HTMLImageElement, ridge: Float32Array | null) => {
  const mask = new Uint8ClampedArray(MASK * MASK);
  if (ridge) {
    for (let y = 0; y < MASK; y++) {
      for (let x = 0; x < MASK; x++) {
        const top = ridge[Math.floor(((x + 0.5) / MASK) * ridge.length)];
        mask[y * MASK + x] = (y + 0.5) / MASK > top && y < MASK * 0.86 ? 255 : 0;
      }
    }
    return mask;
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = MASK;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, MASK, MASK);
  const { data } = ctx.getImageData(0, 0, MASK, MASK);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3];
  return mask;
};

/** Finds the box around the thick of a picture. */
const coreOf = (mask: Uint8ClampedArray): Box => {
  const along = (across: boolean) => {
    const full = Array.from({ length: MASK }, (_, i) => {
      let sum = 0;
      for (let k = 0; k < MASK; k++) sum += mask[across ? k * MASK + i : i * MASK + k] / 255;
      return sum;
    });
    const enough = Math.max(...full) * 0.45;
    return [full.findIndex((v) => v > enough), full.findLastIndex((v) => v > enough) + 1].map((i) => (i / MASK) * 2 - 1);
  };
  const [x0, x1] = along(true);
  const [y0, y1] = along(false);
  return { x0, y0, x1, y1 };
};

export class Plates {
  /** filled in as they arrive */
  readonly plates: (Plate | null)[];

  private readonly program: Program;
  private readonly bake: Program;
  private readonly quad: WebGLBuffer;
  private readonly corners: WebGLVertexArrayObject;
  private readonly texture: WebGLTexture;
  private stale = false;

  constructor(
    private readonly gl: GL,
    private readonly sources: readonly PlateSource[],
  ) {
    this.plates = sources.map(() => null);
    this.program = newProgram(gl, VERTEX, FRAGMENT);
    this.bake = newProgram(gl, BAKE_VERTEX, BAKE);

    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.corners = gl.createVertexArray()!;
    gl.bindVertexArray(this.corners);
    layout(gl, this.bake, [["aCorner", 2]]);
    gl.bindVertexArray(null);

    this.texture = gl.createTexture()!;
    unit(gl, "uPlates");
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RG8, SIZE, SIZE, sources.length);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Adds a picture to the stack. */
  add(i: number, img: HTMLImageElement) {
    const { gl } = this;
    const ridge = this.sources[i].peak ? ridgeOf(img) : null;

    const picture = (name: "uPicture" | "uVeil") => {
      const it = gl.createTexture()!;
      unit(gl, name);
      gl.bindTexture(gl.TEXTURE_2D, it);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return it;
    };
    const raw = picture("uPicture");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const outline = picture("uVeil");
    const steps = ridge ?? new Float32Array(1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, steps.length, 1, 0, gl.RED, gl.FLOAT, steps);

    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.texture, 0, i);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.disable(gl.BLEND);
    // it can't be read while it is being drawn on
    unit(gl, "uPlates");
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    this.bake.use({ w: 1, h: 1, dpr: 1, t: 0, night: 1, cols: 1, rows: 1 }, { uPeak: ridge ? 1 : 0 });
    gl.bindVertexArray(this.corners);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(raw);
    gl.deleteTexture(outline);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    this.stale = true;

    const mask = maskOf(img, ridge);
    this.plates[i] = { aspect: img.naturalWidth / img.naturalHeight, mask, core: coreOf(mask) };
  }

  /** A set of prints that are drawn together. */
  run() {
    const { gl, program } = this;
    const shape = gl.createVertexArray()!;
    gl.bindVertexArray(shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    layout(gl, program, [["aCorner", 2]]);
    const buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    layout(gl, program, PARTS, true);
    gl.bindVertexArray(null);

    let data = new Float32Array(FLOATS * 64);
    let count = 0;
    return {
      set: (prints: readonly Print[]) => {
        if (data.length < prints.length * FLOATS) data = new Float32Array(prints.length * FLOATS);
        let k = 0;
        for (const p of prints) {
          if (!this.plates[p.plate] || (p.line < 0.002 && p.hide < 0.01)) continue;
          data[k] = p.x;
          data[k + 1] = p.y;
          data[k + 2] = p.halfW;
          data[k + 3] = p.halfH;
          data[k + 4] = p.plate;
          data[k + 5] = p.wash;
          data[k + 6] = p.line;
          data[k + 7] = p.tilt;
          data[k + 8] = p.give;
          data[k + 9] = p.hide;
          k += FLOATS;
        }
        count = k / FLOATS;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, k), gl.DYNAMIC_DRAW);
      },
      /** @param color ink to draw with, or null to mark what it hides
          @param top nothing shows above this, px */
      draw: (view: View, scene: readonly number[], color: readonly number[] | null, top = -1e6) => {
        if (count === 0) return;
        unit(gl, "uPlates");
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texture);
        if (this.stale) {
          gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
          this.stale = false;
        }
        program.use(view, {
          uScene: scene,
          uInk: color ?? [0, 0, 0],
          uHiding: color ? 0 : 1,
          uTop: top,
        });
        gl.bindVertexArray(shape);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      },
    };
  }

  /** Where the thick of a print is: its middle, and half its width and height, px. */
  core(p: Print) {
    const plate = this.plates[p.plate];
    if (!plate) return { x: p.x, y: p.y, a: Math.abs(p.halfW), b: p.halfH };
    const { x0, y0, x1, y1 } = plate.core;
    const u = (x0 + x1) / 2;
    const v = (y0 + y1) / 2;
    const c = Math.cos(p.tilt);
    const s = Math.sin(p.tilt);
    return {
      x: p.x + u * p.halfW * c - v * p.halfH * s,
      y: p.y + u * p.halfW * s + v * p.halfH * c,
      a: ((x1 - x0) / 2) * Math.abs(p.halfW),
      b: ((y1 - y0) / 2) * p.halfH,
    };
  }

  /** How well a print hides a point, 0..1. */
  covers(p: Print, x: number, y: number) {
    const plate = this.plates[p.plate];
    if (!plate || p.hide < 0.05) return 0;
    const dx = x - p.x;
    const dy = y - p.y;
    const c = Math.cos(p.tilt);
    const s = Math.sin(p.tilt);
    const u = (dx * c + dy * s) / p.halfW;
    const v = (dy * c - dx * s) / p.halfH;
    if (u <= -1 || u >= 1 || v <= -1 || v >= 1) return 0;
    const i = clamp(Math.floor((u * 0.5 + 0.5) * MASK), 0, MASK - 1);
    const j = clamp(Math.floor((v * 0.5 + 0.5) * MASK), 0, MASK - 1);
    return (plate.mask[j * MASK + i] / 255) * p.hide;
  }
}

export type Run = ReturnType<Plates["run"]>;

/** Fetches and decodes a picture off the main thread. */
export const picture = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};
