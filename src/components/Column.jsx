import { useEffect, useRef, useState } from "react";
import TileView from "@/components/TileView";
import { TILE, dragSource } from "@/lib/drag";
import { countTiles, listTiles, tileAt } from "@/lib/sets";

const GAP = 12;
const LABEL = 22;
const PADDING = 16;
// Browsers stop scrolling properly past some millions of pixels, so a huge
// column shows this many tiles from wherever you jump to.
const WINDOW = 20_000;
const PICK_ALL_LIMIT = 1000;

const number = (value) => value.toLocaleString("en-US");
// 262,144 in full, but 4.3B
const shortNumber = (value) =>
  value < 1e6
    ? number(value)
    : value.toLocaleString("en-US", {
        notation: "compact",
        maximumFractionDigits: 1,
      });

// One grid size: only the tiles in view are drawn
export default function Column({
  query,
  perRow,
  src,
  picked,
  onToggle,
  onPickAll,
}) {
  const { size } = query;
  const total = countTiles(query);
  const scroller = useRef(null);
  const [view, setView] = useState({ width: 0, height: 0 });
  const [top, setTop] = useState(0);
  const [start, setStart] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setView({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    );
    observer.observe(scroller.current);
    return () => observer.disconnect();
  }, []);

  const tile = Math.max(0, (view.width - (perRow - 1) * GAP) / perRow);
  const rowHeight = tile + LABEL + GAP;
  const shown = Math.min(WINDOW, total - start);
  const rows = Math.ceil(shown / perRow);
  const firstRow = Math.max(0, Math.floor((top - PADDING) / rowHeight) - 1);
  const lastRow = Math.min(
    rows,
    Math.ceil((top + view.height) / rowHeight) + 1
  );

  const visible = [];
  if (tile > 0) {
    const end = Math.min(shown, lastRow * perRow);
    for (let i = firstRow * perRow; i < end; i++) visible.push(i);
  }

  function goTo(index) {
    const target = Math.min(total - 1, Math.max(0, index));
    if (total <= WINDOW) {
      scroller.current.scrollTop = Math.floor(target / perRow) * rowHeight;
    } else {
      setStart(target);
      scroller.current.scrollTop = 0;
    }
  }

  return (
    <section className="column" aria-label={`${size} by ${size} grids`}>
      <header className="column__header">
        <h2 className="column__title">
          {size}×{size}
        </h2>
        <span className="column__count" title={number(total)}>
          {shortNumber(total)}
        </span>
        {total <= PICK_ALL_LIMIT ? (
          <button
            type="button"
            className="text-btn"
            onClick={() => onPickAll(listTiles(query))}
          >
            Pick all
          </button>
        ) : (
          <form
            className="column__jump"
            onSubmit={(event) => {
              event.preventDefault();
              const value = new FormData(event.currentTarget).get("number");
              if (value) goTo(Number(value) - 1);
            }}
          >
            <input
              className="column__input"
              name="number"
              type="number"
              min="1"
              max={total}
              placeholder="Go to no."
              aria-label={`Go to ${size} by ${size} number`}
            />
            <button
              type="button"
              className="text-btn"
              onClick={() => goTo(Math.floor(Math.random() * total))}
            >
              Random
            </button>
          </form>
        )}
      </header>
      <div
        className="column__scroll"
        ref={scroller}
        onScroll={(event) => setTop(event.currentTarget.scrollTop)}
      >
        <ol
          className="column__tiles"
          style={{ height: Math.max(0, rows * rowHeight - GAP) }}
        >
          {visible.map((i) => {
            const code = tileAt(query, start + i);
            const isPicked = picked.has(code);
            return (
              <li
                key={start + i}
                className="column__item"
                style={{
                  width: tile,
                  transform: `translate(${(i % perRow) * (tile + GAP)}px, ${
                    Math.floor(i / perRow) * rowHeight
                  }px)`,
                }}
              >
                <button
                  type="button"
                  aria-pressed={isPicked}
                  aria-label={`${size} by ${size} number ${start + i + 1}`}
                  className={`column__tile${
                    isPicked ? " column__tile--picked" : ""
                  }`}
                  onClick={() => onToggle(code)}
                  {...dragSource(TILE, { code })}
                >
                  <TileView src={src} code={code} />
                </button>
                <span className="column__caption">
                  <span className="column__number">
                    {number(start + i + 1)}
                  </span>
                  <span className="column__code">{code}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
