// A mode is one orientation of the square photo. Modes 1–4 are the photo turned
// 0/90/180/270° clockwise; 5–8 are the same four turns of its mirror image.
// A tile is a square grid of modes (rows of numbers), and its code is those
// modes read row by row: "1234" is a 2×2, "123231312" a 3×3.

export const turnsOf = (mode) => (mode - 1) % 4;
export const isFlipped = (mode) => mode > 4;
export const rotationFor = (mode) => turnsOf(mode) * 90;

export const toCode = (modes) => modes.flat().join("");
export const sizeOf = (code) => Math.round(Math.sqrt(code.length));

export function toModes(code) {
  const size = sizeOf(code);
  return Array.from({ length: size }, (_, r) =>
    Array.from(code.slice(r * size, (r + 1) * size), Number)
  );
}

export function isCode(value) {
  return (
    typeof value === "string" &&
    /^[1-8]+$/.test(value) &&
    sizeOf(value) ** 2 === value.length
  );
}

export function filledTile(size, mode = 1) {
  return Array.from({ length: size }, () => Array(size).fill(mode));
}

// Turning a tile 90° clockwise moves every cell and turns every cell's image
export function rotateTile(modes, turns = 1) {
  const turnMode = (mode) =>
    (isFlipped(mode) ? 4 : 0) + ((turnsOf(mode) + 1) % 4) + 1;
  let result = modes;
  for (let t = 0; t < ((turns % 4) + 4) % 4; t++) {
    const n = result.length;
    result = result.map((_, r) =>
      result.map((__, c) => turnMode(result[n - 1 - c][r]))
    );
  }
  return result;
}

// Copy a smaller tile into the grid, snapped to its own size
export function placeTile(grid, tile, row, col) {
  const k = tile.length;
  const top = Math.floor(row / k) * k;
  const left = Math.floor(col / k) * k;
  return grid.map((cells, r) =>
    r < top || r >= top + k
      ? cells
      : cells.map((mode, c) =>
          c < left || c >= left + k ? mode : tile[r - top][c - left]
        )
  );
}

// Fill a grid with random picks from same-sized tiles, each turned at random
export function randomGrid(size, codes) {
  const tiles = codes.map(toModes);
  const k = tiles[0].length;
  let grid = filledTile(size);
  for (let r = 0; r < size; r += k) {
    for (let c = 0; c < size; c += k) {
      const pick = tiles[Math.floor(Math.random() * tiles.length)];
      const turned = rotateTile(pick, Math.floor(Math.random() * 4));
      grid = placeTile(grid, turned, r, c);
    }
  }
  return grid;
}
