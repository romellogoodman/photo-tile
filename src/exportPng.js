// Canvas drawing for exporting tile grids as PNG.
// Works for any square or rectangular grid of rotation modes (1–4).

const COLORS = {
  background: "#f4f1ea",
  text: "#1c1c1c",
  textLight: "#6b6862",
};

const SANS = '"Geist Variable", system-ui, sans-serif';
const MONO = "ui-monospace, Menlo, monospace";

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${src}`));
    img.src = src;
  });
}

// Draw one cell: the image center-cropped to a square (like
// `background-size: cover`), turned (mode - 1) * 90° clockwise.
function drawCell(ctx, img, mode, x, y, size) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  ctx.save();
  ctx.beginPath();
  // Half a pixel of bleed on each side hides antialiased seams between cells
  const b = 0.5;
  const s = size + 2 * b;
  ctx.rect(x - b, y - b, s, s);
  ctx.clip();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(((mode - 1) * Math.PI) / 2);
  if (w && h) {
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = (h - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, -s / 2, -s / 2, s, s);
  } else {
    // No intrinsic size (e.g. an SVG with only a viewBox): fill the cell
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
  }
  ctx.restore();
}

// Center-crop an image to a square canvas once, so every cell draws from a
// plain bitmap. Uses only the destination form of drawImage, which also
// rasterizes SVGs (even ones with only a viewBox) reliably and sharply.
export function prepareSource(img, { vectorSize = 1600 } = {}) {
  const isSvg = /^data:image\/svg|\.svg(\?|#|$)/i.test(
    img.currentSrc || img.src || ""
  );
  const w = img.naturalWidth || img.width || 1;
  const h = img.naturalHeight || img.height || 1;
  const side = isSvg ? vectorSize : Math.min(w, h);
  const k = side / Math.min(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (side - w * k) / 2, (side - h * k) / 2, w * k, h * k);
  return canvas;
}

// Draw a grid of modes (rows of mode numbers) with its top-left at x, y.
export function drawModeGrid(ctx, img, modes, x, y, cellSize) {
  modes.forEach((row, r) => {
    row.forEach((mode, c) => {
      drawCell(ctx, img, mode, x + c * cellSize, y + r * cellSize, cellSize);
    });
  });
}

// Accept rows already, or a flat list of a square grid ([1, 2, 3, 4] → 2x2)
export function toRows(grid) {
  if (Array.isArray(grid[0])) return grid;
  const side = Math.round(Math.sqrt(grid.length));
  return Array.from({ length: side }, (_, r) =>
    grid.slice(r * side, r * side + side)
  );
}

// Lay out labeled grids like the on-screen sheet and return the canvas.
export async function renderSheet({
  src,
  grids,
  columns = 6,
  gridSize = 400,
  padding = 80,
  gap = 64,
  labels,
}) {
  const img = prepareSource(await loadImage(src));
  if (document.fonts?.ready) await document.fonts.ready;

  const rowsOfModes = grids.map(toRows);
  const rows = Math.ceil(rowsOfModes.length / columns);
  const labelGap = Math.round(gridSize * 0.04);
  const fontSize = Math.round(gridSize * 0.08);
  const hasLabels = !labels || labels.some((l) => l.number || l.code);
  const labelHeight = hasLabels ? labelGap + fontSize * 1.4 : 0;
  const line = Math.max(1, Math.round(gridSize / 140));

  const width = padding * 2 + columns * gridSize + (columns - 1) * gap;
  const height =
    padding * 2 + rows * (gridSize + labelHeight) + (rows - 1) * gap;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, width, height);

  rowsOfModes.forEach((modes, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    const x = padding + col * (gridSize + gap);
    const y = padding + row * (gridSize + labelHeight + gap);
    const gridRows = modes.length;
    const gridCols = modes[0].length;
    const cellSize = gridSize / Math.max(gridRows, gridCols);
    const w = cellSize * gridCols;
    const h = cellSize * gridRows;
    const gx = x + (gridSize - w) / 2;

    drawModeGrid(ctx, img, modes, gx, y, cellSize);

    // Thin dark outline, drawn just outside like CSS `outline`
    ctx.strokeStyle = COLORS.text;
    ctx.lineWidth = line;
    ctx.strokeRect(gx - line / 2, y - line / 2, w + line, h + line);

    const number = labels?.[i]?.number ?? String(i + 1);
    const code = labels?.[i]?.code ?? modes.flat().join("");
    const spacing = fontSize * 0.5;
    ctx.textBaseline = "top";
    ctx.font = `${fontSize}px ${SANS}`;
    const numberWidth = ctx.measureText(number).width;
    ctx.font = `${fontSize}px ${MONO}`;
    const codeWidth = code ? ctx.measureText(code).width : 0;
    const total = numberWidth + (code ? spacing + codeWidth : 0);
    const lx = x + (gridSize - total) / 2;
    const ly = y + h + labelGap;

    ctx.font = `${fontSize}px ${SANS}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(number, lx, ly);
    if (code) {
      ctx.font = `${fontSize}px ${MONO}`;
      ctx.fillStyle = COLORS.textLight;
      ctx.fillText(code, lx + numberWidth + spacing, ly);
    }
  });

  return canvas;
}

export function downloadCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Could not encode PNG"));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
      resolve();
    }, "image/png");
  });
}

// Render the sheet and download it as a PNG.
export async function exportSheetPng({
  filename = "photo-tile-sheet.png",
  ...options
}) {
  const canvas = await renderSheet(options);
  await downloadCanvas(canvas, filename);
  return canvas;
}
