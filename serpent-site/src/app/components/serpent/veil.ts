/*
  What is in front of the serpent, as a picture it can be held up against:
  how solid it is in red, and how thick the mist is in green.
*/

import { unit, type GL, type View } from "./gl";

export class Veil {
  private readonly texture: WebGLTexture;
  private readonly frame: WebGLFramebuffer;
  private w = 0;
  private h = 0;

  constructor(private readonly gl: GL) {
    this.texture = gl.createTexture()!;
    this.frame = gl.createFramebuffer()!;
    unit(gl, "uVeil");
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /**
   * @param box the part that is needed, [x, y, w, h] in px
   * @param paint draws whatever is in front
   */
  draw(view: View, box: readonly number[], paint: () => void) {
    const { gl } = this;
    const w = Math.ceil(view.w);
    const h = Math.ceil(view.h);
    unit(gl, "uVeil");
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
    }
    // it can't be read while it is being drawn on
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(box[0]), Math.floor(view.h - box[1] - box[3]), Math.ceil(box[2]) + 1, Math.ceil(box[3]) + 1);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    paint();
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    unit(gl, "uVeil");
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
  }
}
