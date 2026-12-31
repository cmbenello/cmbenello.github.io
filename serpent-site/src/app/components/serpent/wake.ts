/** The serpent as the star field feels it: points along its body, nose first. */
export type Wake = {
  /** `w` is how hard this part of the body pushes, 0..1 */
  samples: { x: number; y: number; tngX: number; tngY: number; w: number }[];
  /** half the width of the body, px */
  radius: number;
};
