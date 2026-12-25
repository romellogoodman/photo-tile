// Which tiles each column lists. "every" is every possible arrangement, worked
// out from its position so that even billions need no memory. "balanced" is the
// short, even-handed list:
//   1×1  each orientation
//   2×2  four different orientations
//   3×3  three orientations, each once in every row and column
//   4×4  the 2×2s mirrored outward (LeWitt's Set II 1234), then four
//        orientations, each once in every row and column

const symbols = (flips) =>
  Array.from({ length: flips ? 8 : 4 }, (_, i) => String(i + 1));

function permutations(items, length) {
  if (length === 0) return [""];
  return items.flatMap((item) =>
    permutations(
      items.filter((other) => other !== item),
      length - 1
    ).map((rest) => item + rest)
  );
}

function combinations(items, length) {
  if (length === 0) return [[]];
  return items.flatMap((item, i) =>
    combinations(items.slice(i + 1), length - 1).map((rest) => [item, ...rest])
  );
}

// Every square using each item once per row and column
function latinSquares(items) {
  const rows = permutations(items, items.length);
  const extend = (square) =>
    square.length === items.length
      ? [square.join("")]
      : rows
          .filter((row) =>
            square.every((above) =>
              Array.from(above).every((item, c) => item !== row[c])
            )
          )
          .flatMap((row) => extend([...square, row]));
  return extend([]);
}

// Mirrors where each mode sits, not the image: abcd → abba cddc cddc abba
export function mirrorCode([a, b, c, d]) {
  const top = a + b + b + a;
  const middle = c + d + d + c;
  return top + middle + middle + top;
}

function buildBalanced(size, flips) {
  const all = symbols(flips);
  if (size === 1) return all;
  const pairs = permutations(all, 4);
  if (size === 2) return pairs;
  const squares = combinations(all, size).flatMap(latinSquares);
  return size === 4 ? [...pairs.map(mirrorCode), ...squares] : squares;
}

const cache = new Map();

export function balancedTiles(size, flips) {
  const key = `${size}-${flips}`;
  if (!cache.has(key)) cache.set(key, buildBalanced(size, flips));
  return cache.get(key);
}

export function countTiles({ size, set, flips }) {
  return set === "every"
    ? (flips ? 8 : 4) ** (size * size)
    : balancedTiles(size, flips).length;
}

export function tileAt({ size, set, flips }, index) {
  if (set !== "every") return balancedTiles(size, flips)[index];
  const base = flips ? 8 : 4;
  let code = "";
  let rest = index;
  for (let i = 0; i < size * size; i++) {
    code = String((rest % base) + 1) + code;
    rest = Math.floor(rest / base);
  }
  return code;
}

export function listTiles(query) {
  return Array.from({ length: countTiles(query) }, (_, i) => tileAt(query, i));
}
