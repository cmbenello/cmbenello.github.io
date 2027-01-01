/*
  The drawings of the clouds or the peaks, as a stack of pictures on the
  graphics card. Each keeps two things: its lines, and what of it is solid.
*/

import { build, type GL, type Program } from "../drawing";

export type Plate = {
  src: string;
  /** turned round, so that all of them face the same way */
  mirrored?: boolean;
};

const HEAD = `#version 300 es
precision highp float;
`;
const VERTEX = `
in vec2 aCorner;
uniform float uMirrored;
out vec2 vUv;
void main() {
  vUv = vec2(mix(aCorner.x, 1. - aCorner.x, uMirrored), aCorner.y);
  gl_Position = vec4(aCorner * 2. - 1., 0., 1.);
}`;
const FRAGMENT = `
in vec2 vUv;
uniform sampler2D uPicture;
uniform float uPeaks;
out vec4 kept;
void main() {
  vec4 raw = texture(uPicture, vUv);
  if (uPeaks < .5) {
    // the darker, the more of a line
    kept = vec4(raw.a * pow(1. - dot(raw.rgb, vec3(1. / 3.)), 1.35), raw.a, 0., 1.);
    return;
  }
  // a peak is lines only: what has some of them above it and below it is rock. Its foot melts away
  float above = raw.a, below = raw.a;
  for (float i = 0.; i < 1.; i += 1. / 128.) {
    above = max(above, textureLod(uPicture, vec2(vUv.x, vUv.y * i), 2.).a);
    below = max(below, textureLod(uPicture, vec2(vUv.x, mix(1., vUv.y, i)), 2.).a);
  }
  float foot = 1. - smoothstep(.62, .98, vUv.y);
  kept = vec4(raw.a, smoothstep(.25, .6, min(above, below)), 0., 1.) * foot;
}`;

/** Lets the page draw its next picture first, so that nothing on it stutters. */
const breathe = () => new Promise((done) => requestAnimationFrame(done));

export class Plates {
  /** width by height of each, once it is there */
  readonly aspects: number[] = [];

  constructor(
    private readonly gl: GL,
    private readonly plates: readonly Plate[],
    private readonly peaks: boolean,
  ) {}

  /** Fetches them all, and leaves them bound for the programs to read. */
  async load() {
    const pictures = await Promise.all(
      this.plates.map(async ({ src }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return img;
      }),
    );
    const { gl, plates, peaks } = this;
    if (gl.isContextLost()) return;
    const wide = 1024;
    const high = peaks ? 1024 : 512;
    const program: Program = build(gl, HEAD, VERTEX, FRAGMENT);
    const shape = gl.createVertexArray();
    const corners = gl.createBuffer();
    gl.bindVertexArray(shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    program.read("aCorner", 2, 2, 0);

    const stack = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, stack);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(wide) + 1, gl.RG8, wide, high, plates.length);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, wide, high);
    gl.disable(gl.BLEND);
    for (const [i, img] of pictures.entries()) {
      await breathe();
      const raw = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, raw);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, stack, 0, i);
      program.use({ uMirrored: [plates[i].mirrored ? 1 : 0], uPeaks: [peaks ? 1 : 0] });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.deleteTexture(raw);
      this.aspects[i] = img.naturalWidth / img.naturalHeight;
    }
    await breathe();
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteVertexArray(shape);
    gl.deleteBuffer(corners);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, stack);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  }
}
