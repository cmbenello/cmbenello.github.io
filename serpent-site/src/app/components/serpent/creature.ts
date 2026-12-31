/*
  Puts the serpent into the scene. It is drawn in ink on a small canvas of its
  own, then laid over the scenery, minus whatever is in front of it.
*/

import { unit, newProgram, layout, type GL, type Program, type View } from "./gl";

/** css px to a veil pixel */
const COARSE = 1;
/** how much of it still shows through what hides it */
const GHOST = 0.05;

const QUAD = `
in vec2 aCorner;
uniform vec4 uBox;
out vec2 vAt, vUv;
void main() {
  vUv = aCorner;
  vAt = uBox.xy + aCorner * uBox.zw;
  gl_Position = place(vAt);
}`;

const LAY = `
in vec2 vAt, vUv;
uniform sampler2D uSerpent, uVeil;
uniform vec2 uUsed;
out vec4 ink;
void main() {
  float hidden = texture(uVeil, vec2(vAt.x, uSize.y - vAt.y) / uSize).a;
  ink = texture(uSerpent, vUv * uUsed) * (1. - hidden * ${(1 - GHOST).toFixed(2)});
}`;

export class Creature {
  /** draw here, in frame px, between `begin` and `lay` */
  readonly ctx: CanvasRenderingContext2D;

  private readonly canvas = document.createElement("canvas");
  private readonly program: Program;
  private readonly quad: WebGLVertexArrayObject;
  private readonly texture: WebGLTexture;
  private readonly veil: WebGLTexture;
  private readonly veilFrame: WebGLFramebuffer;
  private veilW = 0;
  private veilH = 0;
  private box: [number, number, number, number] = [0, 0, 1, 1];
  private used: [number, number] = [1, 1];

  constructor(private readonly gl: GL) {
    this.ctx = this.canvas.getContext("2d")!;
    this.program = newProgram(gl, QUAD, LAY);
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    layout(gl, this.program, [["aCorner", 2]]);
    gl.bindVertexArray(null);
    this.texture = this.newTexture();
    this.veil = this.newTexture();
    this.veilFrame = gl.createFramebuffer()!;
  }

  private newTexture() {
    const { gl } = this;
    const it = gl.createTexture()!;
    unit(gl, "uSerpent");
    gl.bindTexture(gl.TEXTURE_2D, it);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return it;
  }

  /** Clears the canvas and sets it up to cover a box in frame px. */
  begin(box: [number, number, number, number], dpr: number) {
    const { canvas, ctx } = this;
    const x = Math.floor(box[0]);
    const y = Math.floor(box[1]);
    const w = Math.ceil(box[2]);
    const h = Math.ceil(box[3]);
    this.box = [x, y, w, h];
    // grows and shrinks in big steps, as every change makes a new canvas
    const roomy = (px: number, now: number) =>
      px > now || px < now * 0.5 ? Math.ceil((px * 1.25) / 128) * 128 : now;
    const cw = roomy(w * dpr, canvas.width);
    const ch = roomy(h * dpr, canvas.height);
    if (cw !== canvas.width || ch !== canvas.height) {
      canvas.width = cw;
      canvas.height = ch;
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
    }
    this.used = [(w * dpr) / cw, (h * dpr) / ch];
    ctx.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
  }

  /** Lays it over the scene. @param hide draws whatever is in front of it */
  lay(view: View, hide: (() => void) | null) {
    const { gl, box } = this;
    const vw = Math.ceil(view.w / COARSE);
    const vh = Math.ceil(view.h / COARSE);
    unit(gl, "uVeil");
    gl.bindTexture(gl.TEXTURE_2D, this.veil);
    if (vw !== this.veilW || vh !== this.veilH) {
      this.veilW = vw;
      this.veilH = vh;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, vw, vh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.veilFrame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.veil, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.veilFrame);
    gl.viewport(0, 0, vw, vh);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(
      Math.floor(box[0] / COARSE) - 1,
      Math.floor((view.h - box[1] - box[3]) / COARSE) - 1,
      Math.ceil(box[2] / COARSE) + 2,
      Math.ceil(box[3] / COARSE) + 2,
    );
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // the veil texture must not be readable while it is being drawn
    gl.bindTexture(gl.TEXTURE_2D, null);
    hide?.();
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

    unit(gl, "uVeil");
    gl.bindTexture(gl.TEXTURE_2D, this.veil);
    unit(gl, "uSerpent");
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.program.use(view, { uBox: box, uUsed: this.used });
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
