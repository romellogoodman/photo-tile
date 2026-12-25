import TileView from "@/components/TileView";
import { TILE, dragSource, dropTarget } from "@/lib/drag";
import { sizeOf } from "@/lib/tiles";

// The tiles you've chosen, in order. What a click does depends on the view:
// `onUse` paints with it or places it in the book.
export default function PicksPanel({
  picks,
  src,
  hint,
  useLabel,
  inBook,
  canUse,
  activeCode,
  onUse,
  onRemove,
  onDropBefore,
  onClear,
}) {
  return (
    <aside
      className="panel"
      {...dropTarget({ [TILE]: (data) => onDropBefore(data, picks.length) })}
    >
      <header className="panel__header">
        <h2 className="panel__label">Picks</h2>
        <span className="panel__count">{picks.length}</span>
        {picks.length > 0 && (
          <button type="button" className="text-btn" onClick={onClear}>
            Clear
          </button>
        )}
      </header>
      <p className="panel__hint">{hint}</p>
      <ol className="panel__list">
        {picks.map((code, i) => {
          const size = sizeOf(code);
          const name = `${size} by ${size} pick ${i + 1}`;
          return (
            <li
              key={code}
              className="panel__item"
              {...dragSource(TILE, { code, pick: i })}
              {...dropTarget({ [TILE]: (data) => onDropBefore(data, i) })}
            >
              {onUse ? (
                <button
                  type="button"
                  className={`panel__tile${
                    code === activeCode ? " panel__tile--active" : ""
                  }`}
                  aria-label={`${useLabel} ${name}`}
                  disabled={canUse && !canUse(code)}
                  onClick={() => onUse(code)}
                >
                  <TileView src={src} code={code} />
                </button>
              ) : (
                <div className="panel__tile">
                  <TileView src={src} code={code} />
                </div>
              )}
              <span className="panel__caption">
                {size}×{size}
                {inBook.has(code) && (
                  <span className="panel__used">In book</span>
                )}
              </span>
              <button
                type="button"
                className="remove-btn"
                aria-label={`Remove ${name}`}
                onClick={() => onRemove(code)}
              >
                ×
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
