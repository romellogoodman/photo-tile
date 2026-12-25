import { EMPTY_BOOK, pagesFrom } from "@/lib/book";
import { buildPdf } from "@/lib/pdf";
import { cropSquare, releaseSquare, toBlob } from "@/lib/photo";
import { isFlipped, rotationFor, sizeOf } from "@/lib/tiles";
import { createZip } from "@/lib/zip";

// The most tiles each kind of file can hold and still open comfortably
export const LIMITS = { zip: 1000, png: 1000, pdf: 5000 };

const PAPER = "#ffffff";
const INK = "#1b1b1b";

function drawTile(ctx, photo, code, x, y, size) {
  const count = sizeOf(code);
  const cell = size / count;
  // Cells overlap by half a pixel so no seams show between them
  const drawn = cell + 1;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  Array.from(code, Number).forEach((mode, i) => {
    ctx.save();
    ctx.translate(
      x + ((i % count) + 0.5) * cell,
      y + (Math.floor(i / count) + 0.5) * cell
    );
    ctx.rotate((rotationFor(mode) * Math.PI) / 180);
    if (isFlipped(mode)) ctx.scale(-1, 1);
    ctx.drawImage(photo, -drawn / 2, -drawn / 2, drawn, drawn);
    ctx.restore();
  });
  ctx.restore();
}

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  return [canvas, ctx];
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function tileBlob(photo, code, side, format) {
  const [canvas, ctx] = newCanvas(side, side);
  drawTile(ctx, photo, code, 0, 0, side);
  return toBlob(canvas, `image/${format}`, 0.92);
}

const sizeName = (code) => `${sizeOf(code)}x${sizeOf(code)}`;

// The square itself, at every pixel the crop has
export async function exportCrop(photo, crop) {
  const square = await cropSquare(photo, crop);
  releaseSquare(square);
  const name = photo.file.name.replace(/\.[^.]+$/, "");
  download(await toBlob(square.canvas, "image/png"), `${name}-crop.png`);
}

export async function exportTile(photo, code) {
  const blob = await tileBlob(
    photo,
    code,
    sizeOf(code) > 8 ? 4000 : 2400,
    "png"
  );
  download(blob, `photo-tile-${sizeName(code)}.png`);
}

// One image per tile, in a folder per grid size
export async function exportZip(photo, codes, { side, format, onProgress }) {
  const zip = createZip();
  const extension = format === "jpeg" ? "jpg" : format;
  for (const [i, code] of codes.entries()) {
    // A 16×16's code is too long for a filename
    const name = code.length > 81 ? `built-${i + 1}` : code;
    const blob = await tileBlob(photo, code, side, format);
    await zip.add(`photo-tile/${sizeName(code)}/${name}.${extension}`, blob);
    onProgress(i + 1);
  }
  download(zip.finish(), "photo-tile.zip");
}

// Every tile on one image, a block for each grid size
export async function exportSheetPng(photo, codes) {
  const columns = Math.max(4, Math.ceil(Math.sqrt(codes.length * 1.2)));
  const size = Math.min(400, Math.floor(7200 / columns / 1.15));
  const gap = Math.round(size * 0.15);
  const step = size + gap;

  const places = [];
  let row = 0;
  for (const block of bySize(codes)) {
    block.forEach((code, i) =>
      places.push([code, i % columns, row + Math.floor(i / columns)])
    );
    row += Math.ceil(block.length / columns);
  }

  const [canvas, ctx] = newCanvas(columns * step + gap, row * step + gap);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = INK;
  for (const [code, c, r] of places) {
    const x = gap + c * step;
    const y = gap + r * step;
    drawTile(ctx, photo, code, x, y, size);
    ctx.strokeRect(x - 0.5, y - 0.5, size + 1, size + 1);
  }
  download(await toBlob(canvas, "image/png"), "photo-tile-sheet.png");
}

function bySize(codes) {
  return [...new Set(codes.map(sizeOf))]
    .sort((a, b) => a - b)
    .map((size) => codes.filter((code) => sizeOf(code) === size));
}

export async function exportBook(
  photo,
  book,
  filename = "photo-tile-book.pdf"
) {
  const blob = await toBlob(photo, "image/jpeg", 0.92);
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  download(buildPdf(book, { jpeg, side: photo.width }), filename);
}

// A contact sheet is a book: letter pages of captioned tiles
export function exportSheetPdf(photo, codes) {
  const sheet = {
    ...EMPTY_BOOK,
    format: "letter",
    margin: 0.6,
    gap: 0.25,
    captions: true,
    numbers: true,
    pages: bySize(codes).flatMap((block) => pagesFrom(block, "4x5")),
  };
  return exportBook(photo, sheet, "photo-tile-sheet.pdf");
}
