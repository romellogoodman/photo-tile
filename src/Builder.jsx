import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import ExportButton from "@/ExportButton";
import { ModeGrid } from "@/TileView";
import {
  PAIR_TILES,
  SINGLE_TILES,
  filledTile,
  placeTile,
  randomGrid,
  rotateTile,
} from "@/tiles";

function loadGrid(key, size) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved) && saved.length === size) return saved;
  } catch {
    // Fall through to a blank grid
  }
  return filledTile(size);
}

function PaletteGroup({ title, tiles, src, selectedId, onSelect, onRemove }) {
  return (
    <section className="palette__group">
      <h3 className="palette__title">{title}</h3>
      <div className="palette__tiles">
        {tiles.map((tile) => (
          <div key={tile.id} className="palette__entry">
            <button
              type="button"
              title={tile.label}
              className={`palette__tile${
                tile.id === selectedId ? " palette__tile--selected" : ""
              }`}
              onClick={() => onSelect(tile)}
            >
              <ModeGrid src={src} modes={tile.modes} />
            </button>
            {onRemove && (
              <button
                type="button"
                className="palette__remove"
                aria-label="Remove saved tile"
                onClick={() => onRemove(tile)}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// A size×size canvas you paint with any smaller tile
export default function Builder({
  size,
  src,
  savedTiles,
  onSaveTile,
  onRemoveTile,
}) {
  const storageKey = `photo-tile:builder-${size}`;
  const [grid, setGrid] = useState(() => loadGrid(storageKey, size));
  const [brush, setBrush] = useState(PAIR_TILES[0]);
  const [turns, setTurns] = useState(0);
  const [hover, setHover] = useState(null);
  const [isPainting, setIsPainting] = useState(false);

  const brushModes = rotateTile(brush.modes, turns);
  const k = brushModes.length;

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(grid));
    } catch {
      // Storage is a convenience; the grid still works without it
    }
  }, [grid, storageKey]);

  useEffect(() => {
    const stop = () => setIsPainting(false);
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  const groups = [
    { title: "1×1", tiles: SINGLE_TILES },
    { title: "2×2", tiles: PAIR_TILES },
  ];
  if (size > 4) {
    groups.push({ title: "4×4 saved", tiles: savedTiles, removable: true });
  }

  function paint(r, c) {
    setGrid((current) => placeTile(current, brushModes, r, c));
  }

  function isHighlighted(r, c) {
    if (!hover) return false;
    const top = Math.floor(hover.r / k) * k;
    const left = Math.floor(hover.c / k) * k;
    return r >= top && r < top + k && c >= left && c < left + k;
  }

  return (
    <div className="builder">
      <div className="builder__stage">
        <div className="builder__toolbar">
          <Button
            variant="outline"
            onClick={() =>
              setGrid(randomGrid(size, groupTiles(groups, k) ?? [brush]))
            }
          >
            Randomize with {k}×{k}
          </Button>
          <Button variant="outline" onClick={() => setGrid(filledTile(size))}>
            Clear
          </Button>
          <ExportButton
            options={{
              src,
              grids: [grid],
              columns: 1,
              gridSize: size * 100,
              labels: [{ number: "", code: "" }],
              filename: `photo-tile-${size}x${size}.png`,
            }}
          />
          {onSaveTile && (
            <Button onClick={() => onSaveTile(grid)}>Save as 4×4 tile</Button>
          )}
        </div>

        <div className="builder__canvas" onPointerLeave={() => setHover(null)}>
          <ModeGrid
            src={src}
            modes={grid}
            className="grid--canvas"
            cellProps={(r, c) => ({
              className: `grid__cell${
                isHighlighted(r, c) ? " grid__cell--highlight" : ""
              }`,
              onPointerDown: (event) => {
                event.preventDefault();
                setIsPainting(true);
                paint(r, c);
              },
              onPointerEnter: () => {
                setHover({ r, c });
                if (isPainting) paint(r, c);
              },
            })}
          />
        </div>
      </div>

      <aside className="palette">
        <section className="palette__brush">
          <div className="palette__brush-preview">
            <ModeGrid src={src} modes={brushModes} />
          </div>
          <div className="palette__brush-info">
            <span className="palette__title">
              Brush · {k}×{k}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTurns((t) => (t + 1) % 4)}
            >
              Rotate 90°
            </Button>
          </div>
        </section>

        {groups.map((group) =>
          group.tiles.length > 0 ? (
            <PaletteGroup
              key={group.title}
              title={group.title}
              tiles={group.tiles}
              src={src}
              selectedId={brush.id}
              onSelect={(tile) => {
                setBrush(tile);
                setTurns(0);
              }}
              onRemove={group.removable ? onRemoveTile : undefined}
            />
          ) : (
            <section key={group.title} className="palette__group">
              <h3 className="palette__title">{group.title}</h3>
              <p className="palette__empty">
                Build one in the 4×4 tab and save it to use it here.
              </p>
            </section>
          )
        )}
      </aside>
    </div>
  );
}

function groupTiles(groups, k) {
  return groups.find((group) => group.tiles[0]?.modes.length === k)?.tiles;
}
