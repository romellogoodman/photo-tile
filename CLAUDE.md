# Photo Tile

Drop a photo and see its square crop turned and tiled: 1×1, 2×2, 3×3 and 4×4
grids side by side. Pick the good ones, arrange them into a photo book, export.
Began after Sol LeWitt's _Set II 1234_.

## Model

- A **mode** is an orientation: 1–4 = 0/90/180/270° clockwise, 5–8 = the same
  turns of the mirror image (flip first, then turn).
- A **tile** is a square grid of modes. Its **code** is those modes read row by
  row (`"1234"` is a 2×2) and is also its id everywhere: picks, book, storage.
- A column's tiles come from `src/lib/sets.js`. "Every one" is computed from
  the position, never listed: 4×4 has billions. Don't call `listTiles` on it
  without checking `countTiles` first.
- `doc` (`useDoc`) holds picks, book and built canvases, and is what undo
  covers. Change it with `commit(updater, key)`; a key makes a drag one step.
- A **crop** (`src/lib/crop.js`) is a center, zoom and angle on the photo.
  `CropDialog` draws it with CSS and `cropSquare` with canvas; keep them equal.
- Book lengths are inches. `slotBoxes` places tiles for both the screen and the
  PDF, so they match; change layout there only.

## Map

- `src/lib/` — no JSX. `tiles`, `sets`, `crop`, `book` are pure; `pdf` and `zip` are
  hand-written file writers; `photo` crops and stores the photo (IndexedDB).
- `src/components/` — `Column` (virtualized), `PicksPanel`, `Builder`,
  `BookView`, `CropDialog`, `controls` (sidebar fields).
- `src/App.jsx` — state and the sidebar for the three views.

## Conventions

- Stack: React 19 + Vite, plain JS (no TypeScript), `@/` aliases `src/`.
- SCSS with BEM names, all in `src/App.scss`. The look is copied from Postervg
  (tokens, boxed fields, ruler scrollbar); use its tokens.
- Browser storage (the doc, settings, the photo) is a convenience: wrap every
  access in try/catch and work without it.

## Verify

- `npm run lint` and `npm run build` must pass.
- Look at UI changes in a browser (`npm run dev`, port 8080, or the next free
  port). The tile logic in `src/lib/` can be checked by loading it
  through Vite's `ssrLoadModule`, which resolves `@/`.
