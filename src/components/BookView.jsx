import TileView from "@/components/TileView";
import {
  CAPTION_HEIGHT,
  FORMATS,
  inkOn,
  slotBoxes,
  spreadsOf,
} from "@/lib/book";
import { PAGE, TILE, dragSource, dropTarget } from "@/lib/drag";

function Page({ page, index, book, src, selected, width, actions }) {
  const { w, h } = FORMATS[book.format];
  const isFull = page.layout === "full";
  const isSelected = selected?.page === page.id;
  const px = (inches) => (inches / w) * width;

  return (
    <div className="page">
      <div
        className={`page__sheet${isSelected ? " page__sheet--selected" : ""}`}
        style={{
          width,
          height: px(h),
          background: book.paper,
          color: inkOn(book.paper),
        }}
        onClick={() => actions.select({ page: page.id, slot: null })}
      >
        {slotBoxes(book, page.layout).map((box, slot) => {
          const code = page.slots[slot];
          const place = { page: page.id, slot };
          const isActive = isSelected && selected.slot === slot;
          return (
            <div
              key={slot}
              className="page__place"
              style={{
                left: px(box.x),
                top: px(box.y),
                width: px(box.size),
                height: px(box.size),
              }}
              {...dropTarget({
                [TILE]: (data) => actions.dropTile(data, place),
              })}
            >
              <button
                type="button"
                className={`page__slot${code ? "" : " page__slot--empty"}${
                  isActive ? " page__slot--selected" : ""
                }`}
                aria-label={`Page ${index + 1}, place ${slot + 1}${
                  code ? "" : ", empty"
                }`}
                aria-pressed={isActive}
                onClick={(event) => {
                  event.stopPropagation();
                  actions.select(place);
                }}
                {...(code ? dragSource(TILE, { code, place }) : {})}
              >
                {code && <TileView src={src} code={code} />}
              </button>
              {code && book.captions && !isFull && code.length <= 16 && (
                <span
                  className="page__caption"
                  style={{
                    height: px(CAPTION_HEIGHT),
                    fontSize: Math.min(
                      px(7 / 72),
                      px(box.size) / (code.length * 0.6)
                    ),
                  }}
                >
                  {code}
                </span>
              )}
            </div>
          );
        })}
        {book.numbers && !isFull && (
          <span
            className="page__number"
            style={{ bottom: px(0.24), fontSize: px(7 / 72) }}
          >
            {index + 1}
          </span>
        )}
      </div>
      <button
        type="button"
        className="page__handle"
        title="Drag to move this page"
        aria-label={`Select page ${index + 1}`}
        onClick={() => actions.select({ page: page.id, slot: null })}
        {...dragSource(PAGE, { index })}
      >
        <span aria-hidden="true">⠿</span> Page {index + 1}
      </button>
    </div>
  );
}

// Pages side by side as they'd open, starting on a right-hand page
export default function BookView({ book, src, selected, width, actions }) {
  return (
    <ol className="book">
      {spreadsOf(book.pages).map((spread, s) => (
        <li key={s} className="book__spread">
          {spread.map((page, side) => {
            const index = s * 2 + side - 1;
            return page ? (
              <div
                key={page.id}
                className="book__side"
                {...dropTarget({
                  [PAGE]: (data) => actions.dropPage(data.index, index),
                })}
              >
                <Page
                  page={page}
                  index={index}
                  book={book}
                  src={src}
                  selected={selected}
                  width={width}
                  actions={actions}
                />
              </div>
            ) : (
              <div key={side} className="book__side" style={{ width }}>
                {side === 1 && (
                  <button
                    type="button"
                    className="book__add"
                    style={{
                      height:
                        (FORMATS[book.format].h / FORMATS[book.format].w) *
                        width,
                    }}
                    onClick={actions.addPage}
                    {...dropTarget({
                      [PAGE]: (data) => actions.dropPage(data.index, index),
                      [TILE]: (data) => actions.dropOnNewPage(data),
                    })}
                  >
                    + Add page
                  </button>
                )}
              </div>
            );
          })}
        </li>
      ))}
    </ol>
  );
}
