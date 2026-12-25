import { isCode, sizeOf } from "@/lib/tiles";

// A book is a page format and a list of pages; each page has a layout and one
// slot (a tile code or null) for each place in it. All lengths are in inches.

export const FORMATS = {
  square: { label: "Square 8 × 8 in", w: 8, h: 8 },
  portrait: { label: "Portrait 8 × 10 in", w: 8, h: 10 },
  landscape: { label: "Landscape 10 × 8 in", w: 10, h: 8 },
  zine: { label: "Zine 5.5 × 8.5 in", w: 5.5, h: 8.5 },
  letter: { label: "Letter 8.5 × 11 in", w: 8.5, h: 11 },
};

// "full" runs one tile off every edge; the rest are columns × rows
export const LAYOUTS = [
  "full",
  "1x1",
  "1x2",
  "2x1",
  "2x2",
  "2x3",
  "3x3",
  "3x4",
];

export const PAPERS = ["#ffffff", "#f4f1ea", "#1b1b1b"];

export const CAPTION_HEIGHT = 0.22;

export const EMPTY_BOOK = {
  format: "square",
  margin: 0.75,
  gap: 0.35,
  paper: PAPERS[0],
  captions: false,
  numbers: false,
  layout: "1x1",
  pages: [],
};

export const inkOn = (paper) => (paper === "#1b1b1b" ? "#ffffff" : "#1b1b1b");

function columnsAndRows(layout) {
  return layout === "full" ? [1, 1] : layout.split("x").map(Number);
}

export function slotCount(layout) {
  const [cols, rows] = columnsAndRows(layout);
  return cols * rows;
}

// Where each slot of a page sits: squares, centered on the page as a block
export function slotBoxes(book, layout) {
  const { w, h } = FORMATS[book.format];
  if (layout === "full") {
    const size = Math.max(w, h);
    return [{ x: (w - size) / 2, y: (h - size) / 2, size }];
  }
  const [cols, rows] = columnsAndRows(layout);
  const { margin, gap } = book;
  const caption = book.captions ? CAPTION_HEIGHT : 0;
  const size = Math.max(
    0.1,
    Math.min(
      (w - 2 * margin - (cols - 1) * gap) / cols,
      (h - 2 * margin - (rows - 1) * gap) / rows - caption
    )
  );
  const left = (w - cols * size - (cols - 1) * gap) / 2;
  const top = (h - rows * (size + caption) - (rows - 1) * gap) / 2;
  return Array.from({ length: cols * rows }, (_, i) => ({
    x: left + (i % cols) * (size + gap),
    y: top + Math.floor(i / cols) * (size + caption + gap),
    size,
  }));
}

export function newPage(layout, codes = []) {
  return {
    id: crypto.randomUUID(),
    layout,
    slots: Array.from(
      { length: slotCount(layout) },
      (_, i) => codes[i] ?? null
    ),
  };
}

export function pagesFrom(codes, layout) {
  const per = slotCount(layout);
  return Array.from({ length: Math.ceil(codes.length / per) }, (_, i) =>
    newPage(layout, codes.slice(i * per, (i + 1) * per))
  );
}

// Tiles that no longer fit leave the page; they are still in the picks
export function withLayout(page, layout) {
  const kept = page.slots.filter(Boolean);
  return { ...newPage(layout, kept), id: page.id };
}

export function setSlot(pages, id, slot, code) {
  return pages.map((page) =>
    page.id === id
      ? { ...page, slots: page.slots.map((c, i) => (i === slot ? code : c)) }
      : page
  );
}

export function codeIn(pages, place) {
  return (
    pages.find((page) => page.id === place.page)?.slots[place.slot] ?? null
  );
}

export function swapSlots(pages, from, to) {
  const a = codeIn(pages, from);
  const b = codeIn(pages, to);
  return setSlot(setSlot(pages, to.page, to.slot, a), from.page, from.slot, b);
}

// The first empty slot, looking from a page onward and then from the start
export function emptySlot(pages, fromPage) {
  const start = Math.max(
    0,
    pages.findIndex((page) => page.id === fromPage)
  );
  for (const page of [...pages.slice(start), ...pages.slice(0, start)]) {
    const slot = page.slots.indexOf(null);
    if (slot >= 0) return { page: page.id, slot };
  }
  return null;
}

// Take the item at one index out and put it back before another
export function moveItem(items, from, before) {
  const rest = items.filter((_, i) => i !== from);
  rest.splice(before > from ? before - 1 : before, 0, items[from]);
  return rest;
}

// A book opens on a right-hand page: [null, 1], [2, 3], [4, 5]…
export function spreadsOf(pages) {
  const sides = [null, ...pages];
  return Array.from({ length: Math.ceil(sides.length / 2) }, (_, i) => [
    sides[i * 2],
    sides[i * 2 + 1] ?? null,
  ]);
}

const inRange = (value, min, max, fallback) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

// Saved data may be from an older version, so keep only what makes sense
export function normalizeDoc(raw) {
  const book = raw?.book ?? {};
  const pages = Array.isArray(book.pages) ? book.pages : [];
  const builds = Object.entries(raw?.builds ?? {}).filter(
    ([size, code]) => isCode(code) && sizeOf(code) === Number(size)
  );
  return {
    builds: Object.fromEntries(builds),
    picks: [...new Set((raw?.picks ?? []).filter?.(isCode) ?? [])],
    book: {
      format: FORMATS[book.format] ? book.format : EMPTY_BOOK.format,
      margin: inRange(book.margin, 0, 2, EMPTY_BOOK.margin),
      gap: inRange(book.gap, 0, 1, EMPTY_BOOK.gap),
      paper: PAPERS.includes(book.paper) ? book.paper : EMPTY_BOOK.paper,
      captions: book.captions === true,
      numbers: book.numbers === true,
      layout: LAYOUTS.includes(book.layout) ? book.layout : EMPTY_BOOK.layout,
      pages: pages
        .filter((p) => LAYOUTS.includes(p?.layout) && Array.isArray(p.slots))
        .map((p) =>
          newPage(
            p.layout,
            p.slots.map((code) => (isCode(code) ? code : null))
          )
        ),
    },
  };
}
