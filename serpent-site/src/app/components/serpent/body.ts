/** The serpent as the scenery feels it: points along its body wherever it touches. */
export type Body = {
  /** how many entries of each list are in use */
  count: number;
  /** px, in the frame's own terms */
  x: Float32Array;
  y: Float32Array;
  /** px/s, relative to the scenery */
  vx: Float32Array;
  vy: Float32Array;
  /** half its width, px */
  half: Float32Array;
  /** how far this part is up, 0..1 */
  up: Float32Array;
};

const MOST = 96;

export const newBody = (): Body => ({
  count: 0,
  x: new Float32Array(MOST),
  y: new Float32Array(MOST),
  vx: new Float32Array(MOST),
  vy: new Float32Array(MOST),
  half: new Float32Array(MOST),
  up: new Float32Array(MOST),
});
