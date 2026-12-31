/*
  Moving between pages. The pages scroll natively; the scenery behind them
  hardly moves. It thins out and the next comes up in its place, so that the
  change can be felt more than seen.
*/

import { clamp, smoothstep } from "./math";

/** how far the scenery moves per page, as a share of the frame's height */
export const DRIFT = 0.12;
/** pages away at which a scene starts to fade, and at which it has gone */
const HOLD = 0.06;
export const REACH = 0.7;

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
 * How a page's scenery stands: px it has drifted down, how visible it is, and
 * how far past it the reader is.
 * @param away how many pages past it the reader is; negative before it
 * @param still for readers who prefer no motion: only fade
 */
export const sceneAt = (away: number, h: number, still: boolean): [number, number, number] => [
  still ? 0 : -away * DRIFT * h,
  1 - smoothstep(HOLD, REACH, Math.abs(away)),
  still ? 0 : clamp(away, -1, 1),
];

/** Slides and fades the element that holds a page's scenery. Returns px it moved down. */
export const placeScene = (el: HTMLElement, away: number, h: number, still: boolean) => {
  const [slid, seen, past] = sceneAt(away, h, still);
  const { style } = el;
  style.visibility = seen > 0 ? "visible" : "hidden";
  if (seen === 0) return slid;
  style.opacity = seen.toFixed(3);
  const resting = Math.abs(past) < 0.001;
  style.transform = resting ? "none" : `translate3d(0, ${slid.toFixed(1)}px, 0)`;
  // feather the edge that slides into view, so nothing looks cut off
  const mask = resting
    ? "none"
    : `linear-gradient(to ${past > 0 ? "top" : "bottom"}, transparent, #000 ${(Math.abs(past) * 70).toFixed(1)}%)`;
  style.setProperty("-webkit-mask-image", mask);
  style.setProperty("mask-image", mask);
  return slid;
};
