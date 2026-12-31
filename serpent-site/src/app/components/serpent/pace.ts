/*
  Keeps things smooth on slower machines: when most frames come in late it
  draws with fewer pixels, unless that turns out not to help. Once all has
  been well for a while it tries the full number again.
*/

/** a frame this long is late, ms */
const LATE = 21;
/** frames looked at before each decision */
const LOOK = 60;
/** good looks in a row before it tries more pixels */
const CALM = 8;
/** shares of the screen's own resolution */
const LEVELS = [1, 0.72, 0.52] as const;

export class Pace {
  private level = 0;
  private gaps: number[] = [];
  /** the pace before it went down a level just now, else 0 */
  private before = 0;
  private good = 0;
  /** times it may still try going back up */
  private chances = 2;
  private settled = false;

  /** share of the screen's own resolution to draw at */
  get sharp() {
    return LEVELS[this.level];
  }

  /** Forgets the frames so far, e.g. after a pause. */
  rest() {
    this.gaps.length = 0;
  }

  /** @param ms since the last frame. Returns true when `sharp` has changed. */
  frame(ms: number) {
    if (this.settled || this.gaps.push(ms) < LOOK) return false;
    // the middle one, so that a few hiccups don't count
    const pace = this.gaps.sort((a, b) => a - b)[LOOK >> 1];
    const { before } = this;
    this.rest();
    this.before = 0;
    if (before > 0 && pace > before * 0.9) {
      // no better for it, so it isn't the pixels
      this.level--;
      this.settled = true;
      return true;
    }
    if (pace >= LATE) {
      this.good = 0;
      if (this.level === LEVELS.length - 1) return false;
      this.before = pace;
      this.level++;
      return true;
    }
    if (this.level === 0 || this.chances === 0 || ++this.good < CALM) return false;
    this.good = 0;
    this.chances--;
    this.level--;
    return true;
  }
}
