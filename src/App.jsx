import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Builder from "@/Builder";
import ExportButton from "@/ExportButton";
import { ModeGrid, Tile } from "@/TileView";
import { mirrorGrid } from "@/mirror";
import { GRIDS, MODES, rotationFor, toRows } from "@/tiles";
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

const SAVED_KEY = "photo-tile:saved-4x4";

function loadSavedTiles() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    // Start with no saved tiles
  }
  return [];
}

function App() {
  const [image, setImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [savedTiles, setSavedTiles] = useState(loadSavedTiles);
  const [isMirrored, setIsMirrored] = useState(false);
  const inputRef = useRef(null);
  const src = image?.url ?? SAMPLE_IMAGE;

  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image.url);
    };
  }, [image]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedTiles));
    } catch {
      // Saved tiles still work for this visit
    }
  }, [savedTiles]);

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
            One image, four rotations, tiled up from 1×1 to 16×16.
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

      <Tabs defaultValue="2x2" className="workspace">
        <TabsList className="workspace__tabs">
          <TabsTrigger value="2x2">2×2 · all 24</TabsTrigger>
          <TabsTrigger value="4x4">4×4 builder</TabsTrigger>
          <TabsTrigger value="16x16">16×16 builder</TabsTrigger>
        </TabsList>

        <TabsContent value="2x2" className="sheet">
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
            <ExportButton
              size="sm"
              options={{
                src,
                grids: isMirrored ? GRIDS.map(mirrorGrid) : GRIDS,
                labels: GRIDS.map((grid, i) => ({
                  number: String(i + 1),
                  code: grid.join(""),
                })),
                filename: isMirrored
                  ? "photo-tile-mirrored.png"
                  : "photo-tile-sheet.png",
              }}
            >
              Export sheet as PNG
            </ExportButton>
          </div>
          <ol className="sheet__grids">
            {GRIDS.map((grid, i) => (
              <li key={grid.join("")} className="sheet__item">
                <ModeGrid
                  src={src}
                  modes={isMirrored ? mirrorGrid(grid) : toRows(grid, 2)}
                />
                <span className="sheet__label">
                  {i + 1}
                  <span className="sheet__code">{grid.join("")}</span>
                </span>
              </li>
            ))}
          </ol>
        </TabsContent>

        <TabsContent value="4x4">
          <Builder
            size={4}
            src={src}
            onSaveTile={(modes) =>
              setSavedTiles((tiles) => [
                ...tiles,
                {
                  id: `4-${Date.now()}`,
                  label: `Saved ${tiles.length + 1}`,
                  modes,
                },
              ])
            }
          />
        </TabsContent>

        <TabsContent value="16x16">
          <Builder
            size={16}
            src={src}
            savedTiles={savedTiles}
            onRemoveTile={(tile) =>
              setSavedTiles((tiles) => tiles.filter((t) => t.id !== tile.id))
            }
          />
        </TabsContent>
      </Tabs>
    </main>
  );
}

export default App;
