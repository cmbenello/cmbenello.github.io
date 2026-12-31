/*
  Draws the body: a plain round one, softly lit from one side, with only a hint
  of scales. Where it dips under the surface it came through, or passes behind
  something, it is gone from sight.
*/

import { RINGS, type Arch } from "./arch";
import { newProgram, layout, type GL, type Program, type View } from "./gl";
import type { Theme } from "./theme";

/** how strong its ink is, 0..1 */
const STRENGTH = 0.6;
const SIDES = 20;
/** numbers per cross-section */
const RING = 20;
/** the nearer it is the bigger it looks; at this many px it would be twice as big */
const CLOSE = 440;
const PARTS = (end: "A" | "B") =>
  [[`aSpot${end}`, 4], [`aWay${end}`, 4], [`aBack${end}`, 4], [`aShow${end}`, 4], [`aFloor${end}`, 4]] as const;

const VERTEX = `
in vec4 aSpotA, aSpotB; // middle, radius
in vec4 aWayA, aWayB;   // direction, px along the body
in vec4 aBackA, aBackB; // which way its back faces, px above the surface
in vec4 aShowA, aShowB; // behind, shown, soft, grain
in vec4 aFloorA, aFloorB; // the spot below it, its shadow, 1 if it lies deep
uniform float uShadow;
out vec3 vAt, vFace;
out vec4 vBody;         // turn, px along, radius, px above the surface
out vec4 vShow;
out float vFlat;

void main() {
  bool far = gl_VertexID % 2 == 1;
  vec4 spot = far ? aSpotB : aSpotA, way = far ? aWayB : aWayA, back = far ? aBackB : aBackA;
  float side = float(gl_VertexID / 2) / ${SIDES.toFixed(1)} * 2. - 1.;
  if (uShadow > .5) {
    // it falls away from the light, wider and fainter the higher the body is
    vec4 ground = far ? aFloorB : aFloorA;
    float high = max(back.w, 0.);
    float wide = spot.w * 1.25 + high * .12;
    vAt = vec3(ground.xy + vec2(.36, .3) * high + normalize(vec2(-way.y, way.x) + 1e-5) * side * wide, -2000.);
    vBody = vec4(side, 0., spot.w, back.w);
    vShow = vec4(0., ground.z, ground.w, 0.);
    vFace = vec3(0., 0., 1.);
    vFlat = 1.;
    gl_Position = place(vAt.xy);
    return;
  }
  float turn = side * 3.14159265;
  vFace = back.xyz * cos(turn) + cross(way.xyz, back.xyz) * sin(turn);
  vAt = spot.xyz + vFace * (spot.w > 0. ? spot.w + .75 : 0.);
  vBody = vec4(turn, way.w, spot.w, back.w);
  vShow = far ? aShowB : aShowA;
  vFlat = length(way.xy);
  gl_Position = place(vAt.xy);
  gl_Position.z = -vAt.z / 4000.;
}`;

const FRAGMENT = `
in vec3 vAt, vFace;
in vec4 vBody, vShow;
in float vFlat;
uniform sampler2D uVeil;
uniform vec3 uInk, uPaper;
uniform float uShadow;
out vec4 ink;

const vec3 LIGHT = vec3(-.52, -.6, .61);
// scales round the body, and the length of each for its width
const float SPAN = 6.2831853 / 14., STRETCH = 1.5;

float hash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y);
}

// rows of scales, each row half a scale round from the last; the round edges
// point toward the tail. Gives how much line there is here, and how far down
// its scale this is.
vec2 scales(float turn, float along, float r, float face) {
  float tall = SPAN * r * STRETCH;
  float row = floor(along / tall);
  vec2 q = vec2(2. * (fract(turn / SPAN + .5 * mod(row, 2.)) - .5), (along / tall - row) / .97);
  float l = max(length(q), 1e-3);
  vec2 slope = q / l * vec2(2. / (SPAN * r * max(face, .28)), 1. / (.97 * tall * max(vFlat, .3)));
  float off = abs(l - 1.) / length(slope);
  // only their tips catch the light
  float tip = smoothstep(.4, 1.1, q.y);
  float line = clamp(.5 + (.42 * mix(.6, 1.3, tip) - off) * uDpr, 0., 1.);
  return vec2(line * tip, l < 1. ? q.y : 0.);
}

void main() {
  if (uShadow > .5) {
    float high = max(vBody.w, 0.);
    float dark = pow(1. - vBody.x * vBody.x, 1.5) * smoothstep(-.6, .8, vBody.w / vBody.z) * vShow.y / (1. + high / 130.);
    ink = mix(vec4(uInk, 1.) * dark * .1, vec4(uPaper, 1.) * dark * .72, uNight * (1. - vShow.z));
    return;
  }
  vec3 n = normalize(vFace);
  if (n.z <= 0.) discard;
  float r = vBody.z;
  float rim = (1. - sqrt(max(0., 1. - n.z * n.z)) * (r + .75) / r) * r; // px in from its outline
  float above = vBody.w + r * n.z + (noise(vAt.xy * .55) + noise(vAt.xy * 1.3) - 1.) * vShow.w;
  float hidden = texture(uVeil, vec2(vAt.x, uSize.y - vAt.y) / uSize).a * vShow.x;
  float seen = clamp(rim * uDpr + .5, 0., 1.) * smoothstep(0., vShow.z, above) * (1. - hidden) * vShow.y;
  if (seen < .004) discard;

  float facing = dot(n, LIGHT);
  float tone = mix(1. - smoothstep(-.1, 1.2, facing), smoothstep(-.7, 1., facing), uNight);
  vec2 scale = scales(vBody.x, vBody.y, r, n.z);
  float edge = clamp(1.4 - rim, 0., 1.);
  float a = max(scale.x * tone * .46, edge * (.16 + .5 * tone));
  a = max(a, tone * .32 * (.74 + .42 * scale.y)) * ${STRENGTH};
  const float FILL = .93;
  ink = vec4(uPaper * FILL * (1. - a) + uInk * a, FILL * (1. - a) + a) * seen;
}`;

export class Skin {
  private readonly program: Program;
  private readonly shape: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private data = new Float32Array(0);

  constructor(private readonly gl: GL) {
    this.program = newProgram(gl, VERTEX, FRAGMENT);
    this.shape = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    layout(gl, this.program, PARTS("A"), true);
    layout(gl, this.program, PARTS("B"), true, RING);
    gl.bindVertexArray(null);
  }

  /** @param slid px the body has slid along, which moves its scales */
  draw(view: View, arches: readonly Arch[], slid: number, theme: Theme) {
    const { gl } = this;
    const most = arches.length * (RINGS + 2) * RING;
    if (this.data.length < most) this.data = new Float32Array(most);
    const { data } = this;
    let k = 0;
    for (const arch of arches) {
      if (arch.age < 0) continue;
      k = this.write(arch, slid, k);
    }
    const count = k / RING - 1;
    if (count < 1) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, k), gl.DYNAMIC_DRAW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const of = (c: readonly number[]) => c.map((v) => v / 255);
    const pass = (shadow: number) => this.program.use(view, {
      uShadow: shadow,
      uInk: of(theme.ink),
      uPaper: of(theme.paper),
    });
    gl.bindVertexArray(this.shape);
    if (arches.some((arch) => arch.look.shadow > 0)) {
      pass(1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SIDES + 1) * 2, count);
    }
    gl.enable(gl.DEPTH_TEST);
    pass(0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SIDES + 1) * 2, count);
    gl.disable(gl.DEPTH_TEST);
  }

  /** One stretch, pinched shut at both ends so that nothing joins it to the next. */
  private write(arch: Arch, slid: number, from: number) {
    const { data } = this;
    const { x, y, z, out, floor, look } = arch;
    let k = from;
    let along = slid;
    const ring = (i: number, radius: number) => {
      const a = Math.max(0, i - 1);
      const b = Math.min(RINGS - 1, i + 1);
      let tx = x[b] - x[a];
      let ty = y[b] - y[a];
      let tz = z[b] - z[a];
      let l = Math.hypot(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
      // its back, square to the way it runs
      let ox = out[i * 3];
      let oy = out[i * 3 + 1];
      let oz = out[i * 3 + 2];
      const lean = ox * tx + oy * ty + oz * tz;
      ox -= tx * lean;
      oy -= ty * lean;
      oz -= tz * lean;
      l = Math.hypot(ox, oy, oz) || 1;
      data[k] = x[i];
      data[k + 1] = y[i];
      data[k + 2] = z[i];
      data[k + 3] = radius * (1 + z[i] / CLOSE);
      data[k + 4] = tx;
      data[k + 5] = ty;
      data[k + 6] = tz;
      data[k + 7] = along;
      data[k + 8] = ox / l;
      data[k + 9] = oy / l;
      data[k + 10] = oz / l;
      data[k + 11] = arch.lift[i];
      data[k + 12] = arch.behind[i];
      data[k + 13] = look.deep ? 0 : arch.seen;
      data[k + 14] = look.soft;
      data[k + 15] = look.grain;
      data[k + 16] = floor[i * 2];
      data[k + 17] = floor[i * 2 + 1];
      data[k + 18] = radius > 0 ? look.shadow * arch.seen : 0;
      data[k + 19] = look.deep ? 1 : 0;
      k += RING;
    };
    ring(0, 0);
    for (let i = 0; i < RINGS; i++) {
      if (i > 0) along -= Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1], z[i] - z[i - 1]);
      ring(i, look.radius);
    }
    ring(RINGS - 1, 0);
    return k;
  }
}
