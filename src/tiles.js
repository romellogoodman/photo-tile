// A tile is a square grid of rotation modes: rows of numbers 1–4.
// Mode 1 is the image as dropped; each later mode turns it another 90°.
export const MODES = [1, 2, 3, 4];

export function rotationFor(mode) {
  return (mode - 1) * 90;
}

function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
      item,
      ...rest,
    ])
  );
}

// All 24 ways to place the four modes in a 2x2 grid, each mode once
export const GRIDS = permutations(MODES);

export function toRows(flat, size) {
  return Array.from({ length: size }, (_, r) =>
    flat.slice(r * size, (r + 1) * size)
  );
}

export function codeFor(modes) {
  return modes.map((row) => row.join("")).join("/");
}

export const SINGLE_TILES = MODES.map((mode) => ({
  id: `1-${mode}`,
  modes: [[mode]],
}));

export const PAIR_TILES = GRIDS.map((grid, i) => ({
  id: `2-${grid.join("")}`,
  label: String(i + 1),
  modes: toRows(grid, 2),
}));

export function filledTile(size, mode = 1) {
  return Array.from({ length: size }, () => Array(size).fill(mode));
}

// Turning a tile 90° clockwise moves every cell and turns every cell's image
export function rotateTile(modes, turns = 1) {
  let result = modes;
  for (let t = 0; t < ((turns % 4) + 4) % 4; t++) {
    const n = result.length;
    result = result.map((_, r) =>
      result.map((__, c) => (result[n - 1 - c][r] % 4) + 1)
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

export function randomGrid(size, tiles) {
  let grid = filledTile(size);
  const k = tiles[0].modes.length;
  for (let r = 0; r < size; r += k) {
    for (let c = 0; c < size; c += k) {
      const pick = tiles[Math.floor(Math.random() * tiles.length)].modes;
      const turned = rotateTile(pick, Math.floor(Math.random() * 4));
      grid = placeTile(grid, turned, r, c);
    }
  }
  return grid;
}
