/*
  Moving between pages. The pages scroll natively; the scenery behind them
  drifts at a fraction of that speed and cross-fades, so one page sinks into
  the next instead of cutting to it.
*/

import { smoothstep } from "./draw";

/** how far the scenery moves per page, as a share of the frame's height */
export const DRIFT = 0.4;
/** pages away at which a scene has faded out completely */
export const REACH = 0.8;

/** Which page is in view, as a number that slides between 0, 1, 2, 3. */
export const pagePosition = (
  scroller: HTMLElement,
  sections: readonly (HTMLElement | null)[],
) => {
  const view = scroller.clientHeight || 1;
  for (let i = sections.length - 1; i > 0; i--) {
    const section = sections[i];
    if (!section) continue;
    const gap = section.offsetTop - scroller.scrollTop;
    if (gap <= 0.5) return i;
    if (gap < view) return i - gap / view;
  }
  return 0;
};

/**
 * Slides and fades one page's scenery.
 * @param away how many pages past it the reader is; negative before it
 * @param still for readers who prefer no motion: only fade
 */
export const placeScene = (el: HTMLElement, away: number, view: number, still: boolean) => {
  const far = Math.abs(away);
  const { style } = el;
  style.visibility = far < REACH ? "visible" : "hidden";
  if (far >= REACH) return;
  style.opacity = (1 - smoothstep(0.25, REACH, far)).toFixed(3);
  const resting = still || far < 0.001;
  style.transform = resting ? "none" : `translate3d(0, ${(-away * DRIFT * view).toFixed(1)}px, 0)`;
  // feather the edge that slides into view, so nothing looks cut off
  const mask = resting
    ? "none"
    : `linear-gradient(to ${away > 0 ? "top" : "bottom"}, transparent, #000 ${(far * 70).toFixed(1)}%)`;
  style.setProperty("-webkit-mask-image", mask);
  style.setProperty("mask-image", mask);
};
