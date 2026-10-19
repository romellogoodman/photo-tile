// Mirror a 2x2 arrangement outward into a 4x4, as in Sol LeWitt's Set II 1234.
// It mirrors where each mode sits, not the image: a reflected cell keeps the
// same rotation. [a, b, c, d] (row-major) becomes
//   a b b a
//   c d d c
//   c d d c
//   a b b a
export function mirrorGrid([a, b, c, d]) {
  const top = [a, b, b, a];
  const bottom = [c, d, d, c];
  return [top, bottom, [...bottom], [...top]];
}
