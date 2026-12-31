/*
  A map of the blank parts of a page, so the serpent can keep to them and
  stay out from behind the text.
*/

const CELL = 16;
/** clear space is only measured this far, in px */
const FAR = 160;

/** cards and panels hide whatever swims behind them */
const isFilled = (el: Element) => {
  const [, , , alpha = 1] = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
  return alpha > 0.3;
};

export class Quiet {
  private cols = 1;
  private rows = 1;
  private w = 1;
  private h = 1;
  private room = new Float32Array(1).fill(FAR);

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

    const block = (r: DOMRect) => {
      if (r.width < 2 || r.height < 2) return;
      const c0 = Math.max(0, Math.round((r.left - left) / CELL));
      const c1 = Math.min(cols - 1, Math.round((r.right - left) / CELL));
      const r0 = Math.max(0, Math.round((r.top - top) / CELL));
      const r1 = Math.min(rows - 1, Math.round((r.bottom - top) / CELL));
      for (let y = r0; y <= r1; y++) room.fill(0, y * cols + c0, y * cols + c1 + 1);
    };
    const range = document.createRange();
    const words = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      if (!words.currentNode.nodeValue?.trim()) continue;
      range.selectNodeContents(words.currentNode);
      for (const r of range.getClientRects()) block(r);
    }
    section.querySelectorAll("*").forEach((el) => {
      if (el.matches("img, svg, video, button, a") || isFilled(el)) {
        block(el.getBoundingClientRect());
      }
    });

    // distance to the nearest blocked cell: one sweep down, one back up
    const near = (i: number, j: number, d: number) => {
      if (room[j] + d < room[i]) room[i] = room[j] + d;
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
  }

  /** px of blank space around a point; 0 behind content, negative outside the frame */
  at = (x: number, y: number) => {
    const edge = Math.min(x, y, this.w - x, this.h - y);
    if (edge <= 0) return edge;
    const c = Math.min(this.cols - 1, Math.round(x / CELL));
    const r = Math.min(this.rows - 1, Math.round(y / CELL));
    return Math.min(edge, this.room[r * this.cols + c]);
  };
}
