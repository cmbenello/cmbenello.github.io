/*
  The first page's sky: thousands of faint specks and a few hundred twinkling
  stars, or small dashes in the light theme. Each has a place of its own; the
  air carries it off and lets it drift back.
*/

import { newProgram, layout, type GL, type Program, type View } from "./gl";

const VERTEX = `
in vec2 aHome;
in vec4 aLook;    // radius, alpha, angle, a number of its own
in vec2 aTwinkle; // speed and phase; no speed for the specks
uniform float uNear;
out vec2 vAlpha;
flat out float vTurn, vRadius, vSize, vBend, vStar;

void main() {
  float own = aLook.w, near = fract(own * 7.31);
  vec2 home = aHome + vec2(0., uScene.x);
  // the nearer ones are carried further
  float give = mix(.4, 1.3, near);
  vec2 at = home;
  for (int i = 0; i < 4; i++) at = home - air(at).xy * give;
  vec2 wind = air(at).zw;
  float stir = 1. - exp(-dot(wind, wind) / 900.);

  vStar = step(.0001, aTwinkle.x);
  float alpha = aLook.y * (vStar > .5 ? .7 * (.65 + .35 * sin(uTime * aTwinkle.x + aTwinkle.y)) : 1.);
  float night = alpha * (vStar > .5 ? 1. : 1.5) + stir * .14 * near;
  float day = vStar > .5 ? alpha : (alpha * 1.32 + stir * .08) * step(own, .7);
  float seen = feather(aHome.y) * (uNear > .5 ? step(.9, near) : 1.);
  vAlpha = vec2(night, day) * seen;

  // dashes turn with the wind, by the shorter way round; still air has no direction
  float toward = stir > 0. ? atan(wind.y, wind.x) - aLook.z : 0.;
  float turn = atan(sin(2. * toward), cos(2. * toward)) * .5 * stir;
  vTurn = aLook.z + turn;
  vRadius = aLook.x * (vStar > .5 ? 1. : mix(1., 1.15, uNight));
  vBend = (own - .5) * .7 + sin(uTime * .6 + own * 7.2) * .2;
  float dash = aLook.x * 6.6 * (1. - vStar);
  vSize = 2. * max(vRadius, dash * .5 * (1. - uNight)) + 2.;
  gl_Position = place(at);
  gl_PointSize = vSize * uDpr;
}`;

const FRAGMENT = `
in vec2 vAlpha;
flat in float vTurn, vRadius, vSize, vBend, vStar;
uniform vec3 uSpeck, uStar;
out vec4 ink;

void main() {
  vec2 p = (gl_PointCoord - .5) * vSize;
  float soft = max(.42, .5 / uDpr);
  float dot_ = smoothstep(vRadius + soft, vRadius - soft, length(p));
  float cover = dot_ * vAlpha.x * uNight;
  if (uNight < 1.) {
    if (vStar > .5) cover += dot_ * vAlpha.y * (1. - uNight);
    else {
      vec2 q = vec2(p.x * cos(vTurn) + p.y * sin(vTurn), p.y * cos(vTurn) - p.x * sin(vTurn));
      float run = vRadius * 6.6 * .5;
      float along = clamp(q.x / run, -1., 1.);
      float arc = run * 2. * .18 * vBend * .5 * (1. - along * along);
      float off = length(vec2(max(abs(q.x) - run, 0.), q.y - arc));
      float wide = max(.6, vRadius * .85) * .5;
      cover += smoothstep(wide + soft, wide - soft, off) * vAlpha.y * (1. - uNight) * mix(1., 1.35, step(along, 0.));
    }
  }
  ink = vec4(vStar > .5 ? uStar : uSpeck, 1.) * min(cover, 1.);
}`;

const PARTS = [["aHome", 2], ["aLook", 4], ["aTwinkle", 2]] as const;

export class Stars {
  private readonly program: Program;
  private readonly shape: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private count = 0;

  constructor(private readonly gl: GL) {
    this.program = newProgram(gl, VERTEX, FRAGMENT);
    this.shape = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    layout(gl, this.program, PARTS);
    gl.bindVertexArray(null);
  }

  scatter(w: number, h: number) {
    const { gl } = this;
    const specks = Math.min(70000, Math.floor((w * h) / 50));
    const stars = Math.max(160, Math.min(900, Math.floor((w * h) / 1800)));
    this.count = specks + stars;
    const data = new Float32Array(this.count * 8);
    for (let i = 0; i < this.count; i++) {
      const depth = Math.random();
      const star = i >= specks;
      data.set(
        [
          Math.random() * w,
          Math.random() * h,
          star ? 0.22 + Math.pow(depth, 1.6) * 0.9 : 0.6 + depth * 0.7,
          star ? 0.08 + depth * 0.3 : 0.06 + Math.random() * 0.1,
          Math.random() * Math.PI * 2,
          Math.random(),
          star ? 0.3 + Math.random() * 0.9 : 0,
          Math.random() * Math.PI * 2,
        ],
        i * 8,
      );
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  }

  /** @param near only the few that float in front of the serpent */
  draw(view: View, scene: readonly number[], near = false) {
    const { gl } = this;
    const n = view.night;
    const red = [225 / 255, 77 / 255, 82 / 255];
    this.program.use(view, {
      uScene: scene,
      uNear: near ? 1 : 0,
      uSpeck: red.map((c) => c + (1 - c) * n),
      uStar: red.map((c) => 1 - ((1 - c) / 2) * (1 - n)),
    });
    gl.bindVertexArray(this.shape);
    gl.drawArrays(gl.POINTS, 0, this.count);
  }
}
