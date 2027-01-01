/*
  The first page's sky: thousands of faint specks and a few hundred twinkling
  stars, or small dashes in the light theme. Slow currents carry them along, and
  where those run faster they draw out into streams. Now and then a star falls.
  The graphics card does the moving as well as the drawing.
*/

import { CELL, FAR, type TextMap } from "./textmap";

/** specks that make up a falling star */
const FALLING = 90;
/** px beyond the edges where they go out of sight */
const PAD = 24;
/** how many dots follow each speck where it goes fast */
const TAIL = 4;
/** px² of page for each speck, and for each star */
const ROOM = [50, 1800] as const;
const TAU = Math.PI * 2;
/** the red of the light theme */
const RED = [225 / 255, 77 / 255, 82 / 255];

type GL = WebGL2RenderingContext;

export type View = {
  /** css px, and how many of the screen's own are in each */
  w: number;
  h: number;
  dpr: number;
  /** seconds */
  t: number;
  /** 1 = the dark theme, 0 = the light one */
  night: number;
  /** px the page is scrolled */
  scrolled: number;
};

const between = (a: number, b: number) => a + (b - a) * Math.random();

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform float uDpr, uTime, uNight;

// where it all goes, px/s: round big slow swirls with smaller ones in them. Nothing piles up in it
vec2 current(vec2 at) {
  vec2 p = at * .0031 + 3., v = vec2(0.);
  float k = 2.1, a = .5, turn = .7;
  for (int i = 0; i < 6; i++) {
    vec2 d = vec2(cos(turn), sin(turn));
    v += vec2(d.y, -d.x) * a * cos(dot(p, d) * k + uTime * .16 * (.5 + .13 * float(i)) + turn * 5.);
    turn += 2.399;
    k *= 1.34;
    a *= .8;
  }
  return vec2(-7., 2.2) + v * 30.;
}
`;

/** Takes each of them a little further. */
const MOVE = `
in vec4 aAt;      // where, how long it has been there, and how long it stays, s
in vec4 aLook;    // radius, how strong, angle, a number of its own
in vec2 aTwinkle; // speed and phase; no speed for the specks, a negative one for the star that falls
uniform float uDt;
out vec4 vAt;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

void main() {
  float own = aLook.w, near = fract(own * 7.31);
  vAt = aAt;
  if (aTwinkle.x < 0.) return; // the star that falls is laid out along its way, and stays like that
  float along = aTwinkle.x == 0. ? mix(.7, 1.3, near) : .14;
  vec2 halfway = current(aAt.xy) * along * uDt * .5;
  vAt.xy += current(aAt.xy + halfway) * along * uDt;
  vAt.z += uDt;
  // what leaves on one side comes back in on the other
  vAt.xy = mod(vAt.xy + ${PAD}., uSize + ${PAD * 2}.) - ${PAD}.;
  if (aTwinkle.x != 0. || vAt.z < vAt.w) return;
  // it has been there long enough, and goes on somewhere else
  float a = hash(own * 313.7 + uTime * .731), b = hash(a * 571.3 + own), c = hash(b * 719.9 + own * 3.1);
  vAt = vec4(vec2(a, b) * uSize, 0., mix(12., 30., c));
}`;
const NOTHING = `
out vec4 none;
void main() { none = vec4(0.); }`;

const VERTEX = `
in vec4 aAt;
in vec4 aLook;
in vec2 aTwinkle;
uniform vec4 uFall;  // the star that falls: from where, and how far it goes, px
uniform float uFell; // for how long it has, s
uniform float uTail; // 0 = draws them where they are, 1 and up = the dots that follow
uniform vec3 uSpeck, uStar;
uniform sampler2D uText;
uniform vec3 uTextMap; // its cells, and px scrolled
out vec2 vAlpha;
flat out vec3 vColor;
flat out float vTurn, vRadius, vSize, vBend, vStar;

void put(vec2 at, bool seen) {
  gl_Position = seen ? vec4(at / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.) : vec4(2., 2., 0., 1.);
  gl_PointSize = vSize * uDpr;
}

void main() {
  float own = aLook.w, near = fract(own * 7.31);
  vStar = aTwinkle.x == 0. ? 0. : 1.;
  vColor = aTwinkle.x > 0. ? uStar : uSpeck;

  if (aTwinkle.x < 0.) {
    // it leaves its light along the way, and that goes out behind it
    float lit = uFell - aAt.x * .75;
    float a = lit < 0. ? 0. : aLook.y * exp(-lit / .34) * smoothstep(0., .3, aAt.x);
    vAlpha = vec2(a);
    vTurn = vBend = 0.;
    vRadius = aLook.x + .6 * exp(-max(lit, 0.) * 14.);
    vSize = 2. * vRadius + 2.;
    put(uFall.xy + uFall.zw * aAt.x + normalize(vec2(-uFall.w, uFall.z) + 1e-5) * aAt.y, a > .003);
    return;
  }

  vec2 at = aAt.xy, v = current(at);
  float pace = length(v), streams = smoothstep(13., 36., pace);
  float age = uTail / ${TAIL + 1}.;
  at -= v / max(pace, 1.) * uTail * 2.7;
  float seen = vStar > .5 ? 1. : smoothstep(0., 2.5, aAt.z) * smoothstep(0., 2.5, aAt.w - aAt.z);
  seen *= (1. - age) * (uTail > .5 ? streams * .8 : 1.);
  // less of it around text
  float clear = texture(uText, (vec2(at.x, at.y + uTextMap.z) / ${CELL}. + .5) / uTextMap.xy).r * ${FAR}.;
  seen *= mix(.5, 1., smoothstep(2., 60., clear));

  float alpha = aLook.y * (vStar > .5 ? .7 * (.65 + .35 * sin(uTime * aTwinkle.x + aTwinkle.y)) : 1.);
  float night = alpha * (vStar > .5 ? 1.15 : mix(1.5, 3.3, streams * mix(.4, 1., near)));
  float day = vStar > .5 ? alpha : alpha * mix(1.32, 2.6, streams) * step(own, .7);
  vAlpha = vec2(night, day) * seen;

  // dashes turn with the current, by the shorter way round
  float toward = atan(v.y, v.x + 1e-5) - aLook.z;
  vTurn = aLook.z + atan(sin(2. * toward), cos(2. * toward)) * .5 * mix(.25, 1., streams);
  vRadius = aLook.x * (vStar > .5 ? 1. : mix(1., 1.15, uNight)) * mix(1., .65, age);
  vBend = (own - .5) * .7 + sin(uTime * .6 + own * 7.2) * .2;
  float dash = aLook.x * 6.6 * (1. - vStar);
  vSize = 2. * max(vRadius, dash * .5 * (1. - uNight)) + 2.;
  put(at, max(vAlpha.x * uNight, vAlpha.y * (1. - uNight)) > .004);
}`;

const FRAGMENT = `
in vec2 vAlpha;
flat in vec3 vColor;
flat in float vTurn, vRadius, vSize, vBend, vStar;
out vec4 ink;

void main() {
  vec2 p = (gl_PointCoord - .5) * vSize;
  float soft = max(.42, .5 / uDpr);
  float spot = smoothstep(vRadius + soft, vRadius - soft, length(p));
  float cover = spot * vAlpha.x * uNight;
  if (uNight < 1.) {
    if (vStar > .5) cover += spot * vAlpha.y * (1. - uNight);
    else {
      // by day the specks are dashes, a little bent
      vec2 q = vec2(p.x * cos(vTurn) + p.y * sin(vTurn), p.y * cos(vTurn) - p.x * sin(vTurn));
      float run = vRadius * 3.3;
      float along = clamp(q.x / run, -1., 1.);
      float off = length(vec2(max(abs(q.x) - run, 0.), q.y - run * .18 * vBend * (1. - along * along)));
      float wide = max(.3, vRadius * .425);
      cover += smoothstep(wide + soft, wide - soft, off) * vAlpha.y * (1. - uNight) * mix(1., 1.35, step(along, 0.));
    }
  }
  ink = vec4(vColor, 1.) * min(cover, 1.);
}`;

/** @param writes what the vertex shader writes to a buffer, if it works things out instead of drawing */
const build = (gl: GL, vertex: string, fragment: string, writes: string[] = []) => {
  const program = gl.createProgram()!;
  const shaders = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ].map(([type, source]) => {
    const shader = gl.createShader(type as number)!;
    gl.shaderSource(shader, COMMON + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  if (writes.length > 0) gl.transformFeedbackVaryings(program, writes, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error([gl.getProgramInfoLog(program), ...shaders.map((it) => gl.getShaderInfoLog(it))].filter(Boolean).join("\n"));
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  const placeOf = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name) ?? null;
  };
  return {
    /** Lets one of its attributes read from the buffer that is bound. */
    read: (name: string, size: number, stride: number, offset: number) => {
      const at = gl.getAttribLocation(program, name);
      if (at < 0) return;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
    },
    use: (values: Record<string, readonly number[]>) => {
      gl.useProgram(program);
      for (const name in values) {
        const value = values[name];
        const at = placeOf(name);
        if (value.length === 1) gl.uniform1fv(at, value);
        else if (value.length === 2) gl.uniform2fv(at, value);
        else if (value.length === 3) gl.uniform3fv(at, value);
        else gl.uniform4fv(at, value);
      }
    },
  };
};

export class Sky {
  private readonly dots: ReturnType<typeof build>;
  private readonly move: ReturnType<typeof build>;
  private readonly look: WebGLBuffer;
  /** where they are, now and a step ago, and how each program reads them */
  private readonly places: readonly WebGLBuffer[];
  private readonly shapes: readonly { dots: WebGLVertexArrayObject; move: WebGLVertexArrayObject }[];
  private readonly feedback: WebGLTransformFeedback;
  private now = 0;
  private specks = 0;
  private count = 0;
  private text: readonly [number, number] = [1, 1];
  /** the way of the star that falls, when it began to, and when the next one will, s */
  private way: readonly number[] = [0, 0, 1, 1];
  private fell = 1e9;
  private next = 7.5;

  /** Throws if the graphics card can't do it. */
  constructor(private readonly gl: GL) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    const dots = (this.dots = build(gl, VERTEX, FRAGMENT));
    const move = (this.move = build(gl, MOVE, NOTHING, ["vAt"]));
    const look = (this.look = gl.createBuffer()!);
    const shape = (program: typeof dots, places: WebGLBuffer) => {
      const it = gl.createVertexArray()!;
      gl.bindVertexArray(it);
      gl.bindBuffer(gl.ARRAY_BUFFER, look);
      program.read("aLook", 4, 6, 0);
      program.read("aTwinkle", 2, 6, 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      program.read("aAt", 4, 4, 0);
      return it;
    };
    this.places = [gl.createBuffer()!, gl.createBuffer()!];
    this.shapes = this.places.map((it) => ({ dots: shape(dots, it), move: shape(move, it) }));
    this.feedback = gl.createTransformFeedback()!;
    gl.bindVertexArray(null);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  /** Tells it where the text is. */
  around({ cols, rows, bytes }: TextMap) {
    const { gl } = this;
    this.text = [cols, rows];
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  }

  /** Scatters as many of them as a page of this size has room for. */
  fill(w: number, h: number) {
    const { gl } = this;
    const specks = (this.specks = Math.min(40000, Math.floor((w * h) / ROOM[0])));
    const stars = Math.min(900, Math.max(160, Math.floor((w * h) / ROOM[1])));
    const count = (this.count = FALLING + stars + specks);
    const look = new Float32Array(count * 6);
    const at = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const own = Math.random();
      if (i < FALLING) {
        const along = (i + Math.random()) / FALLING;
        look.set([0.55 + along * 0.6, 0.5 + own * 0.5, 0, own, -1, 0], i * 6);
        at.set([along, (Math.random() + Math.random() - 1) * 1.1, 0, 1], i * 4);
        continue;
      }
      const lasts = between(12, 30);
      at.set([between(-PAD, w + PAD), between(-PAD, h + PAD), between(2.5, lasts), lasts], i * 4);
      const angle = Math.random() * TAU;
      if (i < FALLING + stars) {
        const size = Math.random();
        look.set([0.22 + size ** 1.6 * 0.9, 0.08 + size * 0.3, angle, own, between(0.3, 1.2), Math.random() * TAU], i * 6);
      } else look.set([between(0.6, 1.3), between(0.06, 0.16), angle, own, 0, 0], i * 6);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.look);
    gl.bufferData(gl.ARRAY_BUFFER, look, gl.STATIC_DRAW);
    for (const it of this.places) {
      gl.bindBuffer(gl.ARRAY_BUFFER, it);
      gl.bufferData(gl.ARRAY_BUFFER, at, gl.DYNAMIC_COPY);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  /** Moves everything on. @param clear px to the nearest text, for stars to fall where they can be seen */
  step(view: View, dt: number, clear: (x: number, y: number) => number) {
    const { gl } = this;
    if (view.t > this.next) this.drop(view, clear);
    const next = 1 - this.now;
    this.move.use({ uSize: [view.w, view.h], uTime: [view.t], uDt: [dt] });
    gl.bindVertexArray(this.shapes[this.now].move);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.feedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.places[next]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    this.now = next;
  }

  private drop({ w, h, t }: View, clear: (x: number, y: number) => number) {
    let best = -1;
    for (let go = 0; go < 24; go++) {
      const far = between(0.2, 0.36) * Math.max(w, h);
      const slope = between(0.3, 0.7);
      const side = Math.random() < 0.5 ? 1 : -1;
      const way = [Math.random() * w, Math.random() * h * 0.8, side * Math.cos(slope) * far, Math.sin(slope) * far] as const;
      let open = Math.random() * 160;
      for (let k = 0; k <= 6; k++) {
        const x = way[0] + (way[2] * k) / 6;
        const y = way[1] + (way[3] * k) / 6;
        if (x > 0 && x < w && y > 0 && y < h) open += Math.min(80, clear(x, y));
      }
      if (open <= best) continue;
      best = open;
      this.way = way;
    }
    this.fell = t;
    this.next = t + between(6.5, 13.5);
  }

  draw({ w, h, dpr, t, night, scrolled }: View) {
    const { gl, dots, count, specks } = this;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(this.shapes[this.now].dots);
    dots.use({
      uSize: [w, h],
      uDpr: [dpr],
      uTime: [t],
      uNight: [night],
      uTextMap: [...this.text, scrolled],
      uFall: this.way,
      uFell: [t - this.fell],
      uSpeck: RED.map((c) => c + (1 - c) * night),
      uStar: RED.map((c) => 1 - ((1 - c) / 2) * (1 - night)),
      uTail: [0],
    });
    gl.drawArrays(gl.POINTS, 0, count);
    // by night the specks have tails, drawn a dot at a time: as copies they are very slow on some machines
    for (let k = 1; night > 0 && k <= TAIL; k++) {
      dots.use({ uTail: [k] });
      gl.drawArrays(gl.POINTS, count - specks, specks);
    }
  }
}
