# Photo Tile

A prototype for exploring one image's four rotations as tiles, after Sol LeWitt's
_Set II 1234_. Drop an image; see all 24 ways to place its rotations in a 2×2,
then build 4×4 and 16×16 compositions out of smaller tiles.

## Model

- A **mode** is a rotation: 1 = as dropped, 2/3/4 = 90°/180°/270° clockwise.
- A **tile** is a square grid of modes (rows of numbers). Everything — the 24
  2×2 permutations, saved 4×4s, the builder canvases — is just a tile.
- Placing a smaller tile copies its modes into a slot snapped to its own size;
  rotating a tile moves its cells _and_ turns each cell (`rotateTile`).
- The mirrored view mirrors where modes sit, never flips the image.

## Map

- `src/tiles.js` — the pure tile logic (permutations, rotate, place, randomize).
- `src/mirror.js` — LeWitt-style 2×2 → mirrored 4×4.
- `src/TileView.jsx` — `Tile` (one rotated image cell) and `ModeGrid` (a tile).
- `src/Builder.jsx` — the 4×4 / 16×16 canvas and tile palette.
- `src/exportPng.js` — canvas drawing of any mode grid and PNG download;
  `src/ExportButton.jsx` wraps it.
- `src/App.jsx` — drop zone, tabs, the 2×2 sheet, saved-tile state.
- `src/App.scss` — app styles; `src/index.css` — Tailwind + shadcn theme.
- `src/components/ui/` — shadcn components (Base UI underneath); add more with
  `npx shadcn@latest add <name>`.

## Conventions

- Stack: React 19 + Vite, plain JS (no TypeScript), `@/` aliases `src/`.
- App styles are SCSS with BEM class names; shadcn components keep their
  Tailwind classes. Don't mix Tailwind utilities into app markup.
- Browser storage (saved 4×4s, builder canvases) is a convenience: wrap every
  access in try/catch and work without it.

## Verify

- `npm run lint` and `npm run build` must pass.
- Look at UI changes in a browser (`npm run dev`, port 8080, or the next free
  port). The tile logic in `src/tiles.js` is pure and can be checked with a
  `node --input-type=module` one-liner.
