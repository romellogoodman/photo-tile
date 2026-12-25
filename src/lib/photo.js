import { cropSide } from "@/lib/crop";

// The photo: cropping it to a square, and remembering it between visits.

const MAX_SIDE = 3000;
const SCREEN_SIDES = { large: 900, medium: 480, small: 280 };
const VECTOR_SIDE = 1600;

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("This browser can't open that image."));
    img.src = src;
  });
}

export function toBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error("The image was too big to save.")),
      type,
      quality
    );
  });
}

function squareCanvas(side) {
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  return [canvas, ctx];
}

// Cut the crop out as a square canvas, plus smaller copies for the screen
export async function cropSquare({ img, w, h, isVector }, crop) {
  const cut = cropSide({ w, h }, crop);
  const side = isVector
    ? VECTOR_SIDE
    : Math.max(1, Math.min(Math.round(cut), MAX_SIDE));
  const k = side / cut;
  const [canvas, ctx] = squareCanvas(side);
  // Clear parts become white, as they would on paper
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, side, side);
  ctx.translate(side / 2, side / 2);
  ctx.rotate((crop.angle * Math.PI) / 180);
  // Only a destination box, which also rasterizes SVGs sharply
  ctx.drawImage(img, -crop.x * w * k, -crop.y * h * k, w * k, h * k);

  const urls = {};
  for (const [name, target] of Object.entries(SCREEN_SIDES)) {
    const screenSide = Math.min(side, target);
    const [screen, screenCtx] = squareCanvas(screenSide);
    screenCtx.drawImage(canvas, 0, 0, screenSide, screenSide);
    urls[name] = URL.createObjectURL(await toBlob(screen, "image/jpeg", 0.9));
  }
  return { canvas, urls };
}

export function releaseSquare({ urls }) {
  Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
}

// IndexedDB holds the photo itself, because localStorage is too small for one
function openStore(mode) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("photo-tile", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photo");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("photo", mode);
      transaction.oncomplete = () => db.close();
      resolve(transaction.objectStore("photo"));
    };
  });
}

export async function recallPhoto() {
  try {
    const store = await openStore("readonly");
    return await new Promise((resolve, reject) => {
      const request = store.get("current");
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return null;
  }
}

export async function rememberPhoto(file) {
  try {
    const store = await openStore("readwrite");
    if (file) store.put(file, "current");
    else store.delete("current");
  } catch {
    // The photo still works for this visit
  }
}
