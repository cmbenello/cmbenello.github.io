/*
  A map of the blank parts of a page, so the serpent can keep to them, find
  its way between them, and stay out from behind the text.
*/

const CELL = 16;
/** clear space is only measured this far, in px */
const FAR = 160;
/** what it costs to swim a px: behind a card, behind text, and more than 1 where it is tight */
const CARD = 4;
const TEXT = 9;
const TIGHT = 3;
/** px of room that is plenty */
const ROOMY = 56;

export type Spot = { x: number; y: number };

/**
 * Lets values spread over a grid, until each cell is the least of its own and
 * its neighbours' plus the distance, in px, times what the cell costs.
 */
const spread = (value: Float32Array, cols: number, cost?: Float32Array) => {
  const rows = value.length / cols;
  const diagonal = CELL * Math.SQRT2;
  let changed = true;
  const near = (i: number, j: number, px: number) => {
    const via = value[j] + px * (cost ? cost[i] : 1);
    if (via < value[i] - 0.01) {
      value[i] = via;
      changed = true;
    }
  };
  // one sweep down, one back up, and again for ways that wind about
  for (let round = 0; changed && round < 12; round++) {
    changed = false;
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
  /** 1 where a card would hide whatever swims behind it */
  private card = new Uint8Array(1);
  /** what each cell costs to swim through, and what the whole way there does */
  private cost = new Float32Array(1).fill(1);
  private trip = new Float32Array(1);
  private start = 0;

  /**
   * Reads where the content of a section sits.
   * @param left,top the window position that counts as the map's corner
   */
  measure(section: Element, left: number, top: number, w: number, h: number) {
    this.w = w;
    this.h = h;
    const cols = (this.cols = Math.ceil(w / CELL) + 1);
    const rows = (this.rows = Math.ceil(h / CELL) + 1);
    const room = (this.room = new Float32Array(cols * rows).fill(FAR));
    const card = (this.card = new Uint8Array(cols * rows));

    const block = (r: DOMRect, hides = false) => {
      if (r.width < 2 || r.height < 2) return;
      const c0 = Math.max(0, Math.round((r.left - left) / CELL));
      const c1 = Math.min(cols - 1, Math.round((r.right - left) / CELL));
      const r0 = Math.max(0, Math.round((r.top - top) / CELL));
      const r1 = Math.min(rows - 1, Math.round((r.bottom - top) / CELL));
      for (let y = r0; y <= r1; y++) {
        room.fill(0, y * cols + c0, y * cols + c1 + 1);
        if (hides) card.fill(1, y * cols + c0, y * cols + c1 + 1);
      }
    };
    const range = document.createRange();
    const look = (el: Element) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const solid = alphaOf(style.backgroundColor);
      const hides = solid > 0.7 && box.width > 160 && box.height > 90;
      const framed = el.matches("button, a") && parseFloat(style.borderTopWidth) > 0;
      if (solid > 0.3 || framed || el.matches("img, svg, video")) block(box, hides);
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

    // from the nearest blocked cell
    spread(room, cols);

    // on a phone there is no way round the text, so it may as well go behind it
    const text = w < 600 ? 3 : TEXT;
    this.cost = new Float32Array(cols * rows).map((_, i) => {
      if (card[i]) return CARD;
      const space = this.at((i % cols) * CELL, Math.floor(i / cols) * CELL);
      return space < 12 ? text : 1 + TIGHT * Math.max(0, 1 - space / ROOMY);
    });
    this.trip = new Float32Array(cols * rows);
  }

  private cell(x: number, y: number) {
    const c = Math.min(this.cols - 1, Math.max(0, Math.round(x / CELL)));
    const r = Math.min(this.rows - 1, Math.max(0, Math.round(y / CELL)));
    return r * this.cols + c;
  }

  /** Works out the best ways from a spot to everywhere else, for `way` to give. */
  explore(from: Spot) {
    this.start = this.cell(from.x, from.y);
    this.trip.fill(1e9);
    this.trip[this.start] = 0;
    spread(this.trip, this.cols, this.cost);
  }

  /** The best way to a spot from the one last explored. */
  way(to: Spot): Spot[] {
    const { cols, trip, cost } = this;
    const back = [to];
    let i = this.cell(to.x, to.y);
    while (i !== this.start && back.length < 500) {
      const c = i % cols;
      let next = i;
      let least = Infinity;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = i + dy * cols + dx;
          if (j === i || j < 0 || j >= trip.length || c + dx < 0 || c + dx >= cols) continue;
          const via = trip[j] + CELL * Math.hypot(dx, dy) * cost[i];
          if (via < least) {
            least = via;
            next = j;
          }
        }
      }
      if (trip[next] >= trip[i]) break;
      i = next;
      back.push({ x: (i % cols) * CELL, y: Math.floor(i / cols) * CELL });
    }
    return back.reverse();
  }

  /** px of blank space around a point; 0 behind content, negative outside the frame */
  at = (x: number, y: number) => {
    const edge = Math.min(x, y, this.w - x, this.h - y);
    return edge <= 0 ? edge : Math.min(edge, this.room[this.cell(x, y)]);
  };

  /** 1 behind a card, else 0 */
  behind = (x: number, y: number) => {
    if (Math.min(x, y, this.w - x, this.h - y) <= 0) return 0;
    return this.card[this.cell(x, y)];
  };

  /** Up to `most` blank spots, at least `gap` px from one another. */
  spots(most: number, gap: number) {
    const found: Spot[] = [];
    for (let i = 0; i < 400 && found.length < most; i++) {
      const x = Math.random() * this.w;
      const y = Math.random() * this.h;
      if (this.at(x, y) < 48) continue;
      if (found.every((p) => Math.hypot(p.x - x, p.y - y) > gap)) found.push({ x, y });
    }
    return found;
  }
}
