/*
  A map of the blank parts of a page, so that the serpent only shows where
  there is no text in front of it, and of the cards it can come out from behind.
*/

const CELL = 16;
/** clear space is only measured this far, in px */
const FAR = 240;

/** a place on the page, and how much blank space is around it, px */
export type Spot = { x: number; y: number; room: number };
/** something solid on the page, and its edges, px */
export type Card = { x0: number; y0: number; x1: number; y1: number; el: Element };

/** Fills in how far each cell of a grid is from the nearest one that holds 0, px. */
const spread = (value: Float32Array, cols: number) => {
  const rows = value.length / cols;
  const near = (i: number, j: number, px: number) => {
    value[i] = Math.min(value[i], value[j] + px);
  };
  const diagonal = CELL * Math.SQRT2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (x > 0) near(i, i - 1, CELL);
      if (y === 0) continue;
      near(i, i - cols, CELL);
      if (x > 0) near(i, i - cols - 1, diagonal);
      if (x < cols - 1) near(i, i - cols + 1, diagonal);
    }
  }
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = cols - 1; x >= 0; x--) {
      const i = y * cols + x;
      if (x < cols - 1) near(i, i + 1, CELL);
      if (y === rows - 1) continue;
      near(i, i + cols, CELL);
      if (x > 0) near(i, i + cols - 1, diagonal);
      if (x < cols - 1) near(i, i + cols + 1, diagonal);
    }
  }
};

/** how solid a CSS colour is, 0..1 */
const alphaOf = (color: string) => {
  const [, , , alpha = 1] = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  return alpha;
};

export class Quiet {
  private cols = 1;
  private rows = 1;
  private w = 1;
  private h = 1;
  private room = new Float32Array(1).fill(FAR);
  /** the same, as if there were no cards */
  private free = new Float32Array(1).fill(FAR);
  /** 1 where a card would hide whatever is behind it */
  private card = new Uint8Array(1);
  /** the cards themselves, px */
  readonly cards: Card[] = [];

  /**
   * Reads where the content of a section sits.
   * @param frame what the map covers
   * @param shift px that the section still has to scroll up before it is in place
   */
  measure(section: Element, frame: DOMRect, w: number, h: number, shift = 0) {
    const { left } = frame;
    const top = frame.top + shift;
    this.w = w;
    this.h = h;
    const cols = (this.cols = Math.ceil(w / CELL) + 1);
    const rows = (this.rows = Math.ceil(h / CELL) + 1);
    const room = (this.room = new Float32Array(cols * rows).fill(FAR));
    const free = (this.free = new Float32Array(cols * rows).fill(FAR));
    const card = (this.card = new Uint8Array(cols * rows));
    this.cards.length = 0;

    /** @param el the card that this is, if it hides what is behind it */
    const block = (r: DOMRect, el?: Element) => {
      if (r.width < 2 || r.height < 2) return;
      const c0 = Math.max(0, Math.round((r.left - left) / CELL));
      const c1 = Math.min(cols - 1, Math.round((r.right - left) / CELL));
      const r0 = Math.max(0, Math.round((r.top - top) / CELL));
      const r1 = Math.min(rows - 1, Math.round((r.bottom - top) / CELL));
      for (let y = r0; y <= r1; y++) {
        room.fill(0, y * cols + c0, y * cols + c1 + 1);
        (el ? card : free).fill(el ? 1 : 0, y * cols + c0, y * cols + c1 + 1);
      }
      if (!el) return;
      this.cards.push({ x0: r.left - left, y0: r.top - top, x1: r.right - left, y1: r.bottom - top, el });
    };
    const range = document.createRange();
    const look = (el: Element) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const solid = alphaOf(style.backgroundColor);
      const hides = solid > 0.7 && box.width > 160 && box.height > 90;
      const framed = el.matches("button, a") && parseFloat(style.borderTopWidth) > 0;
      if (solid > 0.3 || framed || el.matches("img, svg, video")) block(box, hides ? el : undefined);
      // whatever is on a card goes with the card
      if (hides) return;
      for (const child of el.childNodes) {
        if (child instanceof Element) look(child);
        else if (child.nodeValue?.trim()) {
          range.selectNodeContents(child);
          for (const r of range.getClientRects()) block(r);
        }
      }
    };
    look(section);
    // what floats over the pages doesn't scroll with them
    for (const el of document.querySelectorAll("[data-floating]")) {
      const r = el.getBoundingClientRect();
      block(new DOMRect(r.left, r.top + shift, r.width, r.height));
    }

    spread(room, cols);
    spread(free, cols);
  }

  private cell(x: number, y: number) {
    const c = Math.min(this.cols - 1, Math.max(0, Math.round(x / CELL)));
    const r = Math.min(this.rows - 1, Math.max(0, Math.round(y / CELL)));
    return r * this.cols + c;
  }

  /** px of blank space around a point; 0 behind content, negative outside the frame */
  at = (x: number, y: number) => {
    const edge = Math.min(x, y, this.w - x, this.h - y);
    return edge <= 0 ? edge : Math.min(edge, this.room[this.cell(x, y)]);
  };

  /** px to the nearest text; what is on a card doesn't count, as the card is in front of it */
  text = (x: number, y: number) => {
    const edge = Math.min(x, y, this.w - x, this.h - y);
    return edge <= 0 ? edge : Math.min(edge, this.free[this.cell(x, y)]);
  };

  /** 1 behind a card, else 0 */
  behind = (x: number, y: number) => {
    if (Math.min(x, y, this.w - x, this.h - y) <= 0) return 0;
    return this.card[this.cell(x, y)];
  };

  /** Up to `most` blank spots, the roomiest first, at least `gap` px from one another. */
  spots(most: number, gap: number) {
    const tried = Array.from({ length: 500 }, () => {
      const x = Math.random() * this.w;
      const y = Math.random() * this.h;
      return { x, y, room: this.at(x, y) };
    }).sort((a, b) => b.room - a.room);
    const found: Spot[] = [];
    for (const spot of tried) {
      if (found.length === most || spot.room < 40) break;
      if (found.every((p) => Math.hypot(p.x - spot.x, p.y - spot.y) > gap)) found.push(spot);
    }
    return found;
  }
}
