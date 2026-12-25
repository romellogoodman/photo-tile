import { CAPTION_HEIGHT, FORMATS, inkOn, slotBoxes } from "@/lib/book";
import { isFlipped, rotationFor, sizeOf } from "@/lib/tiles";

// Writes a PDF by hand: the photo is stored once and every cell is that same
// image placed at an angle, so a long book stays small and prints sharp.

const PT = 72;
const n = (value) => Number(value.toFixed(3)).toString();

function rgb(hex) {
  return [1, 3, 5].map((i) => n(parseInt(hex.slice(i, i + 2), 16) / 255));
}

// Digits are all 0.556 em wide in Helvetica, and captions are only digits
function centeredText(text, cx, y, fontSize) {
  const x = cx - (text.length * 0.556 * fontSize) / 2;
  return `BT /F ${n(fontSize)} Tf ${n(x)} ${n(y)} Td (${text}) Tj ET`;
}

// The matrix that lands the unit-square image centered on (cx, cy)
function cellMatrix(mode, cx, cy, size) {
  const angle = (rotationFor(mode) * Math.PI) / 180;
  const cos = Math.round(Math.cos(angle)) * size;
  const sin = Math.round(Math.sin(angle)) * size;
  const flip = isFlipped(mode) ? -1 : 1;
  const [a, b, c, d] = [flip * cos, -flip * sin, sin, cos];
  return [a, b, c, d, cx - (a + c) / 2, cy - (b + d) / 2].map(n).join(" ");
}

function drawTile(code, x, top, size) {
  const count = sizeOf(code);
  const cell = size / count;
  const ops = [`q ${n(x)} ${n(top - size)} ${n(size)} ${n(size)} re W n`];
  Array.from(code, Number).forEach((mode, i) => {
    const cx = x + ((i % count) + 0.5) * cell;
    const cy = top - (Math.floor(i / count) + 0.5) * cell;
    // Cells overlap by a hair so viewers don't show seams between them
    ops.push(`q ${cellMatrix(mode, cx, cy, cell + 0.3)} cm /P Do Q`);
  });
  ops.push("Q");
  return ops.join("\n");
}

function drawPage(page, index, book) {
  const { w, h } = FORMATS[book.format];
  const ops = [
    `${rgb(book.paper).join(" ")} rg 0 0 ${n(w * PT)} ${n(h * PT)} re f`,
    `${rgb(inkOn(book.paper)).join(" ")} rg`,
  ];
  slotBoxes(book, page.layout).forEach((box, i) => {
    const code = page.slots[i];
    if (!code) return;
    const top = (h - box.y) * PT;
    const size = box.size * PT;
    ops.push(drawTile(code, box.x * PT, top, size));
    // Codes longer than a 4×4 would run past the tile
    if (book.captions && page.layout !== "full" && code.length <= 16) {
      const fontSize = Math.min(7, size / (code.length * 0.556));
      const y = top - size - CAPTION_HEIGHT * PT * 0.65;
      ops.push(centeredText(code, box.x * PT + size / 2, y, fontSize));
    }
  });
  if (book.numbers && page.layout !== "full") {
    ops.push(centeredText(String(index + 1), (w * PT) / 2, 0.3 * PT, 7));
  }
  return ops.join("\n");
}

// book: { format, margin, gap, paper, captions, numbers, pages }
export function buildPdf(book, { jpeg, side }) {
  const { w, h } = FORMATS[book.format];
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;

  function write(chunk) {
    const bytes = typeof chunk === "string" ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  }
  function object(id, dict, stream) {
    offsets[id] = length;
    write(`${id} 0 obj\n`);
    if (stream) {
      const bytes =
        typeof stream === "string" ? encoder.encode(stream) : stream;
      write(`<< ${dict} /Length ${bytes.length} >>\nstream\n`);
      write(bytes);
      write("\nendstream");
    } else {
      write(`<< ${dict} >>`);
    }
    write("\nendobj\n");
  }

  const pageId = (i) => 5 + i * 2;
  write("%PDF-1.4\n");
  object(1, "/Type /Catalog /Pages 2 0 R");
  object(
    2,
    `/Type /Pages /Count ${book.pages.length} /Kids [${book.pages
      .map((_, i) => `${pageId(i)} 0 R`)
      .join(" ")}]`
  );
  object(
    3,
    `/Type /XObject /Subtype /Image /Width ${side} /Height ${side} ` +
      "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode",
    jpeg
  );
  object(4, "/Type /Font /Subtype /Type1 /BaseFont /Helvetica");
  book.pages.forEach((page, i) => {
    object(
      pageId(i),
      `/Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(w * PT)} ${n(h * PT)}] ` +
        "/Resources << /XObject << /P 3 0 R >> /Font << /F 4 0 R >> >> " +
        `/Contents ${pageId(i) + 1} 0 R`
    );
    object(pageId(i) + 1, "", drawPage(page, i, book));
  });

  const xref = length;
  write(
    `xref\n0 ${offsets.length}\n0000000000 65535 f \n` +
      offsets
        .slice(1)
        .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
        .join("") +
      `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\n` +
      `startxref\n${xref}\n%%EOF`
  );
  return new Blob(parts, { type: "application/pdf" });
}
