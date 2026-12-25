import { useEffect, useRef, useState } from "react";
import { Button, Slider } from "@/components/controls";
import {
  FULL_CROP,
  MAX_ANGLE,
  MAX_ZOOM,
  clampCrop,
  cropSide,
  panCrop,
  zoomCrop,
} from "@/lib/crop";
import { rotationFor, sizeOf } from "@/lib/tiles";

const MARGIN = 48;
const PREVIEW = 208;
const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

// The photo placed so its crop fills a square of `size` px around the center
// of whatever box it is in
function PlacedPhoto({ photo, crop, size }) {
  const scale = size / cropSide(photo, crop);
  const x = crop.x * 100;
  const y = crop.y * 100;
  return (
    <img
      className="crop__photo"
      src={photo.url}
      alt=""
      draggable={false}
      style={{
        width: photo.w * scale,
        height: photo.h * scale,
        transformOrigin: `${x}% ${y}%`,
        transform: `translate(${-x}%, ${-y}%) rotate(${crop.angle}deg)`,
      }}
    />
  );
}

function Preview({ photo, crop, code }) {
  const count = sizeOf(code);
  return (
    <div
      className="crop__preview"
      style={{ gridTemplateColumns: `repeat(${count}, 1fr)` }}
    >
      {Array.from(code, Number).map((mode, i) => (
        <div
          key={i}
          className="crop__preview-cell"
          style={{ transform: `rotate(${rotationFor(mode)}deg)` }}
        >
          <PlacedPhoto photo={photo} crop={crop} size={PREVIEW / count} />
        </div>
      ))}
    </div>
  );
}

// Works on a copy of the crop; nothing changes until Done
export default function CropDialog({
  photo,
  initial,
  onDone,
  onExport,
  onClose,
}) {
  const [crop, setCrop] = useState(() => clampCrop(photo, initial));
  const [frame, setFrame] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dialog = useRef(null);
  const stage = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    stage.current.focus();
    return () => element.close();
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setFrame(Math.max(80, Math.min(width, height) - 2 * MARGIN));
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  // React's own wheel handler can't stop the page from zooming on a pinch
  useEffect(() => {
    const element = stage.current;
    function onWheel(event) {
      event.preventDefault();
      if (!frame) return;
      const box = element.getBoundingClientRect();
      const px = (event.clientX - box.x - box.width / 2) / frame;
      const py = (event.clientY - box.y - box.height / 2) / frame;
      // A trackpad pinch arrives as small ctrl+wheel steps
      const speed = event.ctrlKey ? 0.01 : 0.002;
      const factor = Math.exp(-event.deltaY * speed);
      setCrop((c) => zoomCrop(photo, c, c.zoom * factor, px, py));
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [photo, frame]);

  function onKeyDown(event) {
    const step = event.shiftKey ? 10 : 1;
    if (ARROWS[event.key]) {
      event.preventDefault();
      const [dx, dy] = ARROWS[event.key];
      setCrop((c) =>
        panCrop(photo, c, (dx * step) / frame, (dy * step) / frame)
      );
    } else if (event.key === "+" || event.key === "=") {
      setCrop((c) => zoomCrop(photo, c, c.zoom * 1.05));
    } else if (event.key === "-") {
      setCrop((c) => zoomCrop(photo, c, c.zoom / 1.05));
    } else if (event.key === "Enter") {
      event.preventDefault();
      onDone(crop);
    }
  }

  const side = Math.round(cropSide(photo, crop));

  return (
    <dialog
      ref={dialog}
      className="crop"
      aria-label="Crop photo"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        ref={stage}
        className={`crop__stage${isDragging ? " crop__stage--dragging" : ""}`}
        tabIndex={0}
        role="group"
        aria-label="Photo. Arrow keys move it, plus and minus zoom."
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setIsDragging(true);
        }}
        onPointerMove={(event) => {
          if (!isDragging) return;
          const dx = event.movementX / frame;
          const dy = event.movementY / frame;
          setCrop((c) => panCrop(photo, c, dx, dy));
        }}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
      >
        <PlacedPhoto photo={photo} crop={crop} size={frame} />
        <div className="crop__frame" style={{ width: frame, height: frame }} />
      </div>

      <aside className="crop__side">
        <h2 className="crop__title">Crop</h2>
        <p className="sidebar__note">
          Drag the photo to move it. Scroll or pinch to zoom in on a spot. Arrow
          keys nudge.
        </p>
        <div className="crop__controls">
          <Slider
            label="Zoom"
            min={0}
            max={Math.log2(MAX_ZOOM)}
            step={0.01}
            value={Math.log2(crop.zoom)}
            onChange={(value) => setCrop((c) => zoomCrop(photo, c, 2 ** value))}
            format={() => `${crop.zoom.toFixed(1)}×`}
          />
          <Slider
            label="Angle"
            min={-MAX_ANGLE}
            max={MAX_ANGLE}
            step={0.1}
            value={crop.angle}
            onChange={(angle) =>
              setCrop((c) => clampCrop(photo, { ...c, angle }))
            }
            format={(value) => `${value.toFixed(1)}°`}
          />
        </div>
        <div className="crop__previews">
          <Preview photo={photo} crop={crop} code="1234" />
          <Preview photo={photo} crop={crop} code="123231312" />
        </div>
        {!photo.isVector && (
          <p className="sidebar__note">
            {side.toLocaleString("en-US")} px square. Prints sharply up to{" "}
            {(side / 300).toFixed(1)} in wide.
          </p>
        )}
        <div className="crop__actions">
          <Button onClick={() => setCrop(clampCrop(photo, FULL_CROP))}>
            Reset
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button onClick={() => onExport(crop)}>Export crop</Button>
          <Button primary onClick={() => onDone(crop)}>
            Done
          </Button>
        </div>
      </aside>
    </dialog>
  );
}
