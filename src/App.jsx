import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { mirrorGrid } from "./mirror";
import "./App.scss";

// A quarter circle in one corner, so each rotation reads differently
const SAMPLE_IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      '<rect width="100" height="100" fill="#f4f1ea"/>' +
      '<path d="M0 0 H100 A100 100 0 0 1 0 100 Z" fill="#1c1c1c"/>' +
      "</svg>"
  );

// Mode 1 is the image as dropped; each later mode turns it another 90°
const MODES = [1, 2, 3, 4];

function rotationFor(mode) {
  return (mode - 1) * 90;
}

function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
      item,
      ...rest,
    ])
  );
}

// All 24 ways to place the four modes in a 2x2 grid, each mode once
const GRIDS = permutations(MODES);

function Tile({ src, mode }) {
  return (
    <div
      className="tile"
      style={{
        backgroundImage: `url("${src}")`,
        transform: `rotate(${rotationFor(mode)}deg)`,
      }}
    />
  );
}

function App() {
  const [image, setImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isMirrored, setIsMirrored] = useState(false);
  const inputRef = useRef(null);
  const src = image?.url ?? SAMPLE_IMAGE;

  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image.url);
    };
  }, [image]);

  function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    setImage({ url: URL.createObjectURL(file), name: file.name });
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    loadFile(event.dataTransfer.files[0]);
  }

  return (
    <main className="app">
      <aside className="source">
        <header className="source__header">
          <h1 className="source__title">Photo Tile</h1>
          <p className="source__subtitle">
            Every arrangement of four rotations in a 2×2 grid.
          </p>
        </header>

        <button
          type="button"
          className={`dropzone${isDragging ? " dropzone--active" : ""}`}
          onClick={() => inputRef.current.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <img className="dropzone__image" src={src} alt="" />
          <span className="dropzone__hint">
            {image ? image.name : "Drop an image here, or click to choose"}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            loadFile(event.target.files[0]);
            event.target.value = "";
          }}
        />

        <ol className="modes">
          {MODES.map((mode) => (
            <li key={mode} className="modes__item">
              <div className="modes__tile">
                <Tile src={src} mode={mode} />
              </div>
              <span className="modes__label">
                {mode} · {rotationFor(mode)}°
              </span>
            </li>
          ))}
        </ol>

        {image && (
          <Button variant="outline" onClick={() => setImage(null)}>
            Use sample image
          </Button>
        )}
      </aside>

      <section className="sheet">
        <div className="sheet__view" role="group" aria-label="Grid size">
          <Button
            size="sm"
            variant={isMirrored ? "outline" : "default"}
            aria-pressed={!isMirrored}
            onClick={() => setIsMirrored(false)}
          >
            2×2
          </Button>
          <Button
            size="sm"
            variant={isMirrored ? "default" : "outline"}
            aria-pressed={isMirrored}
            onClick={() => setIsMirrored(true)}
          >
            Mirrored 4×4
          </Button>
        </div>
        <ol className="sheet__grids">
          {GRIDS.map((grid, i) => (
            <li key={grid.join("")} className="sheet__item">
              <div className={`grid${isMirrored ? " grid--mirrored" : ""}`}>
                {(isMirrored ? mirrorGrid(grid).flat() : grid).map(
                  (mode, cell) => (
                    <Tile key={cell} src={src} mode={mode} />
                  )
                )}
              </div>
              <span className="sheet__label">
                {i + 1}
                <span className="sheet__code">{grid.join("")}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}

export default App;
