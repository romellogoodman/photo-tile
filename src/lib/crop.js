// A crop is where the square sits on the photo: its center (x and y, each 0–1
// across the photo), how far it is zoomed in, and how far the photo is turned
// under it, in degrees. Zoom 1 is the biggest square that fits at that angle.

export const FULL_CROP = { x: 0.5, y: 0.5, zoom: 1, angle: 0 };
export const MAX_ZOOM = 10;
export const MAX_ANGLE = 45;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const radians = (degrees) => (degrees * Math.PI) / 180;

// How much more room a turned square takes along each edge of the photo
const spread = (angle) =>
  Math.abs(Math.cos(radians(angle))) + Math.abs(Math.sin(radians(angle)));

// The side of the square, in photo pixels
export function cropSide({ w, h }, { zoom, angle }) {
  return Math.min(w, h) / spread(angle) / zoom;
}

// Keep the whole square on the photo
export function clampCrop(photo, crop) {
  const zoom = clamp(crop.zoom, 1, MAX_ZOOM);
  const angle = clamp(crop.angle, -MAX_ANGLE, MAX_ANGLE);
  const reach = (cropSide(photo, { zoom, angle }) * spread(angle)) / 2;
  const x = clamp(crop.x, reach / photo.w, 1 - reach / photo.w);
  const y = clamp(crop.y, reach / photo.h, 1 - reach / photo.h);
  return { x, y, zoom, angle };
}

// Slide the photo by a distance measured in widths of the square
export function panCrop(photo, crop, dx, dy) {
  const side = cropSide(photo, crop);
  const cos = Math.cos(radians(crop.angle));
  const sin = Math.sin(radians(crop.angle));
  return clampCrop(photo, {
    ...crop,
    x: crop.x - ((dx * cos + dy * sin) * side) / photo.w,
    y: crop.y - ((dy * cos - dx * sin) * side) / photo.h,
  });
}

// Zoom, holding still the spot (px, py) widths away from the square's center
export function zoomCrop(photo, crop, zoom, px = 0, py = 0) {
  const next = clamp(zoom, 1, MAX_ZOOM);
  const shift = 1 - next / crop.zoom;
  return panCrop(photo, { ...crop, zoom: next }, px * shift, py * shift);
}

export function isCrop(value) {
  return ["x", "y", "zoom", "angle"].every((key) =>
    Number.isFinite(value?.[key])
  );
}
