/* A map of how far each spot is from the nearest text, so that the stars can make way for it. */

/** px along each side of a cell */
export const CELL = 16;
/** px at which it stops counting */
export const FAR = 240;

const alphaOf = (color: string) => {
  const [, , , alpha = 1] = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  return alpha;
};

/** Fills in how far every cell is from the nearest one that is 0. */
const spread = (room: Float32Array, cols: number) => {
  const rows = room.length / cols;
  const diagonal = CELL * Math.SQRT2;
  const near = (i: number, j: number, px: number) => {
    if (room[j] + px < room[i]) room[i] = room[j] + px;
  };
  // once from the top left, and once back
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (x > 0) near(i, i - 1, CELL);
      if (y === 0) continue;
      near(i, i - cols, CELL);
      if (x > 0) near(i, i - cols - 1, diagonal);
      if (x < cols - 1) near(i, i - cols + 1, diagonal);
    }
  for (let y = rows - 1; y >= 0; y--)
    for (let x = cols - 1; x >= 0; x--) {
      const i = y * cols + x;
      if (x < cols - 1) near(i, i + 1, CELL);
      if (y === rows - 1) continue;
      near(i, i + cols, CELL);
      if (x > 0) near(i, i + cols - 1, diagonal);
      if (x < cols - 1) near(i, i + cols + 1, diagonal);
    }
};

export class TextMap {
  cols = 1;
  rows = 1;
  private room = new Float32Array(1).fill(FAR);

  /** Maps these sections for the whole length that they scroll, in px from the top left of the box. */
  measure(sections: readonly (HTMLElement | null)[], scrolled: number, box: DOMRect) {
    const top = box.top - scrolled;
    const tall = sections.reduce((most, it) => Math.max(most, it ? it.offsetTop + it.offsetHeight : 0), box.height);
    const cols = (this.cols = Math.ceil(box.width / CELL) + 1);
    const rows = (this.rows = Math.ceil(tall / CELL) + 1);
    const room = (this.room = new Float32Array(cols * rows).fill(FAR));
    const block = (r: DOMRect) => {
      if (r.width < 2 || r.height < 2) return;
      const left = Math.max(0, Math.round((r.left - box.left) / CELL));
      const right = Math.min(cols - 1, Math.round((r.right - box.left) / CELL));
      const last = Math.min(rows - 1, Math.round((r.bottom - top) / CELL));
      for (let y = Math.max(0, Math.round((r.top - top) / CELL)); y <= last; y++) room.fill(0, y * cols + left, y * cols + right + 1);
    };
    const range = document.createRange();
    const look = (el: Element) => {
      const style = getComputedStyle(el);
      const button = el.matches("a, button") && parseFloat(style.borderTopWidth) > 0;
      if (button || alphaOf(style.backgroundColor) > 0.3 || el.matches("img, svg, video")) block(el.getBoundingClientRect());
      for (const child of el.childNodes) {
        if (child instanceof Element) look(child);
        else if (child.nodeValue?.trim()) {
          range.selectNodeContents(child);
          for (const r of range.getClientRects()) block(r);
        }
      }
    };
    for (const section of sections) if (section) look(section);
    spread(room, cols);
  }

  /** the map as the graphics card takes it: 0 = text, 255 = far from it */
  get bytes() {
    return Uint8Array.from(this.room, (px) => (Math.min(px, FAR) / FAR) * 255);
  }

  /** px to the nearest text */
  at(x: number, y: number) {
    const col = Math.min(this.cols - 1, Math.max(0, Math.round(x / CELL)));
    const row = Math.min(this.rows - 1, Math.max(0, Math.round(y / CELL)));
    return this.room[row * this.cols + col];
  }
}
