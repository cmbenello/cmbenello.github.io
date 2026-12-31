/* The little WebGL that the scenery shares. */

import { CELL, PAD } from "./air";

export type GL = WebGL2RenderingContext;
type Values = Record<string, number | readonly number[]>;

/** what every shader can read: where it is, when it is, and the air */
export type View = {
  /** css px */
  w: number;
  h: number;
  dpr: number;
  /** seconds */
  t: number;
  /** 1 = pale ink on a dark page, 0 = dark ink on a pale page */
  night: number;
  /** the air's grid */
  cols: number;
  rows: number;
};

export type Program = {
  use: (view: View, values?: Values) => void;
  attribute: (name: string) => number;
};

/** texture units, by the sampler that reads them */
const UNITS = { uAir: 0, uPlates: 1, uPicture: 2, uVeil: 3 } as const;
export const unit = (gl: GL, name: keyof typeof UNITS) => gl.activeTexture(gl.TEXTURE0 + UNITS[name]);

const COMMON = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform vec2 uSize;
uniform float uDpr, uTime, uNight;
uniform vec2 uGrid;
uniform sampler2D uAir;

// how far what is here has to go to get back to its place, and the wind
vec4 air(vec2 at) {
  return texture(uAir, (at / ${CELL.toFixed(1)} + ${PAD.toFixed(1)}) / uGrid);
}

vec4 cubic(float v) {
  vec4 n = vec4(1., 2., 3., 4.) - v;
  vec4 s = n * n * n;
  float x = s.x, y = s.y - 4. * s.x, z = s.z - 4. * s.y + 6. * s.x;
  return vec4(x, y, z, 6. - x - y - z) / 6.;
}

// the same without the creases a coarse grid leaves in fine lines
vec4 airSmooth(vec2 at) {
  vec2 st = at / ${CELL.toFixed(1)} + ${PAD.toFixed(1)} - .5;
  vec2 f = fract(st);
  st -= f;
  vec4 xc = cubic(f.x), yc = cubic(f.y);
  vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
  vec4 o = (st.xxyy + vec2(-.5, 1.5).xyxy + vec4(xc.yw, yc.yw) / s) / uGrid.xxyy;
  float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w);
  return mix(
    mix(texture(uAir, o.yw), texture(uAir, o.xw), sx),
    mix(texture(uAir, o.yz), texture(uAir, o.xz), sx), sy);
}

// a page's scenery: px it has drifted, how visible it is, pages scrolled past it
uniform vec3 uScene;
float feather(float y) {
  float far = abs(uScene.z);
  if (far < .001) return uScene.y;
  float edge = uScene.z > 0. ? uSize.y - y : y;
  return uScene.y * clamp(edge / (uSize.y * far * .7), 0., 1.);
}
vec4 place(vec2 at) {
  return vec4(at / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}
`;

const shader = (gl: GL, type: number, source: string) => {
  const it = gl.createShader(type)!;
  gl.shaderSource(it, COMMON + source);
  gl.compileShader(it);
  if (!gl.getShaderParameter(it, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getShaderInfoLog(it) ?? "shader failed to compile");
  }
  return it;
};

export const newProgram = (gl: GL, vertex: string, fragment: string): Program => {
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(program) ?? "program failed to link");
  }
  gl.useProgram(program);
  for (const [name, at] of Object.entries(UNITS)) {
    gl.uniform1i(gl.getUniformLocation(program, name), at);
  }
  const known = new Map<string, WebGLUniformLocation | null>();
  const set = (name: string, value: number | readonly number[]) => {
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
    const at = known.get(name) ?? null;
    if (at === null) return;
    if (typeof value === "number") gl.uniform1f(at, value);
    else if (value.length === 2) gl.uniform2f(at, value[0], value[1]);
    else if (value.length === 3) gl.uniform3f(at, value[0], value[1], value[2]);
    else gl.uniform4f(at, value[0], value[1], value[2], value[3]);
  };
  return {
    attribute: (name) => gl.getAttribLocation(program, name),
    use: (view, values = {}) => {
      gl.useProgram(program);
      set("uSize", [view.w, view.h]);
      set("uDpr", view.dpr);
      set("uTime", view.t);
      set("uNight", view.night);
      set("uGrid", [view.cols, view.rows]);
      for (const name in values) set(name, values[name]);
    },
  };
};

/** Lays out interleaved float attributes, e.g. [["aHome", 2], ["aLook", 4]]. */
export const layout = (
  gl: GL,
  program: Program,
  parts: readonly (readonly [string, number])[],
  perInstance = false,
  /** floats to skip first */
  from = 0,
) => {
  const stride = parts.reduce((sum, [, size]) => sum + size, 0) * 4;
  let offset = from * 4;
  for (const [name, size] of parts) {
    const at = program.attribute(name);
    if (at >= 0) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(at, perInstance ? 1 : 0);
    }
    offset += size * 4;
  }
};
