import side from "./side-figures.json";

/*
  Pongation's rules (Pongation.py in that repo), to play it live on the page: the
  same maze, balls, directions and bounces. Sizes are in the program's pixels.
*/

const { cells } = side.maze;
const COLS = cells[0].length;
const ROWS = cells.length;
const CELL = 75;
const WALL = 5;
const BALL = 18;
const SPEED = 15;
const STARTS = [12, 25, 37]; // where in the first cell the balls begin, across and down

// The map of blocked spots has a margin one ball wide, because a ball by an outer
// wall looks past it.
const WIDTH = COLS * CELL + WALL + 2 * BALL;
const HEIGHT = ROWS * CELL + WALL + 2 * BALL;

// Every spot where a ball's top left corner can't be, because the ball would touch a wall.
function findBlocked() {
  const blocked = new Uint8Array(WIDTH * HEIGHT);
  const addWall = (x: number, y: number, width: number, height: number) => {
    for (let row = y + 1; row < y + height + BALL; row++) {
      blocked.fill(1, row * WIDTH + x + 1, row * WIDTH + x + width + BALL);
    }
  };
  cells.forEach((row, r) =>
    [...row].forEach((digit, c) => {
      const walls = parseInt(digit, 16); // 8 top, 4 right, 2 bottom, 1 left
      const [x, y] = [c * CELL, r * CELL];
      if (walls & 8) addWall(x, y, CELL, WALL);
      if (walls & 4) addWall(x + CELL, y, WALL, CELL);
      if (walls & 2) addWall(x, y + CELL, CELL, WALL);
      if (walls & 1) addWall(x, y, WALL, CELL);
    }),
  );
  return blocked;
}

// One ball per degree from each start, except straight to the right.
function launch() {
  const balls: { x: number; y: number; dx: number; dy: number }[] = [];
  for (let degree = 1; degree < 360; degree++) {
    const angle = (degree * Math.PI) / 180;
    // A few directions come to exactly half a pixel. The tiny push makes every browser round them alike.
    const dx = Math.round(SPEED * Math.cos(angle) + 1e-9);
    const dy = Math.round(SPEED * Math.sin(angle) + 1e-9);
    for (const x of STARTS) for (const y of STARTS) balls.push({ x, y, dx, dy });
  }
  return balls;
}

export function newRun() {
  const blocked = findBlocked();
  const hitsWall = (x: number, y: number) => blocked[(y + BALL) * WIDTH + x + BALL] === 1;
  const balls = launch();

  // If a wall is in the way, a ball tries each direction on its own, and turns back in the one it blocks.
  const step = () => {
    for (const ball of balls) {
      let { x, y } = ball;
      if (!hitsWall(x + ball.dx, y + ball.dy)) {
        x += ball.dx;
        y += ball.dy;
      } else {
        if (hitsWall(x + ball.dx, y)) ball.dx = -ball.dx;
        else x += ball.dx;
        if (hitsWall(x, y + ball.dy)) ball.dy = -ball.dy;
        else y += ball.dy;
      }
      ball.x = x;
      ball.y = y;
    }
  };
  return { balls, step };
}

// From the program's pixels to the figure's, which are half as big as the page's.
const { scale, left, top } = side.maze;
const place = (x: number, y: number) => [Math.round(left + x * scale), Math.round(top + y * scale)] as const;
export const middleOf = (ball: { x: number; y: number }) => place(ball.x + BALL / 2, ball.y + BALL / 2);

export const MAZE_WALLS = cells
  .flatMap((row, r) =>
    [...row].map((digit, c) => {
      const walls = parseInt(digit, 16);
      const [x0, y0] = place(c * CELL, r * CELL);
      const [x1, y1] = place((c + 1) * CELL, (r + 1) * CELL);
      // Neighbors share their walls, so only the last column and row draw a right or a bottom one.
      return [
        walls & 8 ? `M${x0} ${y0}H${x1}` : "",
        walls & 1 ? `M${x0} ${y0}V${y1}` : "",
        walls & 4 && c === COLS - 1 ? `M${x1} ${y0}V${y1}` : "",
        walls & 2 && r === ROWS - 1 ? `M${x0} ${y1}H${x1}` : "",
      ].join("");
    }),
  )
  .join("");
