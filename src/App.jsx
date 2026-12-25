import { useCallback, useEffect, useRef, useState } from "react";
import BookView from "@/components/BookView";
import Builder from "@/components/Builder";
import Column from "@/components/Column";
import CropDialog from "@/components/CropDialog";
import PicksPanel from "@/components/PicksPanel";
import TileView from "@/components/TileView";
import {
  Button,
  Choice,
  Section,
  Select,
  Slider,
  Toggle,
} from "@/components/controls";
import {
  FORMATS,
  LAYOUTS,
  PAPERS,
  codeIn,
  emptySlot,
  moveItem,
  newPage,
  pagesFrom,
  setSlot,
  swapSlots,
  withLayout,
} from "@/lib/book";
import {
  LIMITS,
  exportBook,
  exportCrop,
  exportSheetPdf,
  exportSheetPng,
  exportTile,
  exportZip,
} from "@/lib/exports";
import { countTiles, listTiles } from "@/lib/sets";
import {
  filledTile,
  randomGrid,
  rotateTile,
  sizeOf,
  toCode,
  toModes,
} from "@/lib/tiles";
import { useDoc } from "@/lib/useDoc";
import { usePhoto } from "@/lib/usePhoto";
import { useSetting } from "@/lib/useSetting";
import "./App.scss";

const VIEWS = [
  ["grids", "Grids"],
  ["build", "Build"],
  ["book", "Book"],
];
const BUILD_SIZES = [4, 6, 8, 12, 16];
const LAYOUT_NAMES = {
  full: "Full",
  ...Object.fromEntries(LAYOUTS.slice(1).map((l) => [l, l.replace("x", "×")])),
};
const layoutOptions = LAYOUTS.map((l) => [l, LAYOUT_NAMES[l]]);

const blank = (size) => toCode(filledTile(size));
const isOneOf = (values) => (value) => values.includes(value);
const isBoolean = (value) => typeof value === "boolean";
const inches = (value) => `${value.toFixed(2)} in`;

function App() {
  const [notice, setNotice] = useState(null);
  const photo = usePhoto(setNotice);
  const { doc, commit, undo, redo, canUndo, canRedo } = useDoc();
  const { picks, book, builds } = doc;

  const [view, setView] = useSetting(
    "view",
    "grids",
    isOneOf(VIEWS.map(([v]) => v))
  );
  const [maxSize, setMaxSize] = useSetting(
    "max-size",
    3,
    isOneOf([1, 2, 3, 4])
  );
  const [set, setSet] = useSetting(
    "set",
    "balanced",
    isOneOf(["balanced", "every"])
  );
  const [flips, setFlips] = useSetting("flips", false, isBoolean);
  const [perRow, setPerRow] = useSetting("per-row", 2, isOneOf([1, 2, 3, 4]));
  const [target, setTarget] = useState("all");
  const [format, setFormat] = useState("jpeg");
  const [side, setSide] = useState(1200);

  const [buildSize, setBuildSize] = useSetting(
    "build-size",
    4,
    isOneOf(BUILD_SIZES)
  );
  const [brush, setBrush] = useState("1234");

  const [selected, setSelected] = useState(null);
  const [pageWidth, setPageWidth] = useSetting(
    "page-width",
    300,
    Number.isFinite
  );

  const [busy, setBusy] = useState(null);
  const [isCropping, setIsCropping] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const fileInput = useRef(null);
  const src = photo.square?.urls ?? null;

  // ---- picks and book ----

  const setPicks = (update) =>
    commit((d) => ({ ...d, picks: update(d.picks) }));
  const setBook = (patch, key) =>
    commit((d) => ({ ...d, book: { ...d.book, ...patch } }), key);
  const setPages = useCallback(
    (update) =>
      commit((d) => ({
        ...d,
        book: { ...d.book, pages: update(d.book.pages) },
      })),
    [commit]
  );

  const togglePick = (code) =>
    setPicks((list) =>
      list.includes(code) ? list.filter((c) => c !== code) : [...list, code]
    );
  const addPicks = (codes) =>
    setPicks((list) => [...new Set([...list, ...codes])]);

  // Dropped on the picks: reorder a pick, or add a tile from elsewhere
  function dropOnPicks(data, before) {
    setPicks((list) => {
      const from = list.indexOf(data.code);
      if (from >= 0) return moveItem(list, from, before);
      return [...list.slice(0, before), data.code, ...list.slice(before)];
    });
  }

  const selectedIndex = book.pages.findIndex((p) => p.id === selected?.page);
  const selectedPage = book.pages[selectedIndex];
  const selectedCode =
    selected && selected.slot !== null ? codeIn(book.pages, selected) : null;

  // A clicked pick goes to the selected place, else the next empty one
  function placeInBook(code) {
    const place =
      selectedPage && selected.slot !== null
        ? selected
        : emptySlot(book.pages, selected?.page);
    if (!place) {
      const page = newPage(book.layout, [code]);
      setPages((pages) => [...pages, page]);
      setSelected({ page: page.id, slot: null });
      return;
    }
    const pages = setSlot(book.pages, place.page, place.slot, code);
    setPages(() => pages);
    setSelected(emptySlot(pages, place.page) ?? { ...place, slot: null });
  }

  function addPage(codes = []) {
    const page = newPage(book.layout, codes);
    setPages((pages) => [...pages, page]);
    setSelected({ page: page.id, slot: codes.length ? null : 0 });
  }

  function movePage(from, to) {
    setPages((pages) => moveItem(pages, from, from < to ? to + 1 : to));
  }

  const bookActions = {
    select: setSelected,
    addPage: () => addPage(),
    dropOnNewPage: (data) => addPage([data.code]),
    dropPage: movePage,
    dropTile: (data, place) => {
      setPages((pages) =>
        data.place
          ? swapSlots(pages, data.place, place)
          : setSlot(pages, place.page, place.slot, data.code)
      );
      setSelected(place);
    },
  };

  function fillBook() {
    setPages(() => pagesFrom(picks, book.layout));
    setSelected(null);
  }

  // ---- building ----

  const buildCode = builds[buildSize] ?? blank(buildSize);
  const canPaint = (code) =>
    sizeOf(code) < buildSize && buildSize % sizeOf(code) === 0;
  const activeBrush = canPaint(brush) ? brush : "1";
  const brushSize = sizeOf(activeBrush);
  const setBuild = (update, key) =>
    commit((d) => {
      const current = d.builds[buildSize] ?? blank(buildSize);
      const next = update(current);
      if (next === current) return d;
      return { ...d, builds: { ...d.builds, [buildSize]: next } };
    }, key);
  const brushQueries = [
    { size: 1, set: "balanced", flips },
    { size: 2, set: "balanced", flips: false },
  ];

  function randomize() {
    const known = brushQueries.find((q) => q.size === brushSize);
    const options = known
      ? listTiles(known)
      : picks.filter((code) => sizeOf(code) === brushSize);
    setBuild(() =>
      toCode(randomGrid(buildSize, options.length ? options : [activeBrush]))
    );
  }

  // ---- exporting ----

  const sizes = [1, 2, 3, 4].slice(0, maxSize);
  const queries = sizes.map((size) => ({ size, set, flips }));
  const activeTarget =
    target === "picks" || target === "all" || Number(target) <= maxSize
      ? target
      : "all";
  const targetQueries = queries.filter(
    (q) => activeTarget === "all" || String(q.size) === activeTarget
  );
  const exportCount =
    activeTarget === "picks"
      ? picks.length
      : targetQueries.reduce((sum, q) => sum + countTiles(q), 0);
  const exportCodes = () =>
    activeTarget === "picks" ? picks : targetQueries.flatMap(listTiles);
  const cannotExport = (limit) =>
    !photo.square || busy !== null || !exportCount || exportCount > limit;

  async function run(name, job) {
    setBusy(name);
    setNotice(null);
    try {
      await job(photo.square.canvas);
    } catch (error) {
      setNotice(`That export didn't work. ${error.message}`);
    } finally {
      setBusy(null);
    }
  }

  // ---- window ----

  useEffect(() => {
    function onKeyDown(event) {
      if (document.querySelector("dialog[open]")) return;
      if (event.target.closest("input:not([type=range]), select")) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (event.key === "Escape") {
        setSelected(null);
      } else if (
        (event.key === "Backspace" || event.key === "Delete") &&
        view === "book" &&
        selected &&
        selected.slot !== null
      ) {
        event.preventDefault();
        setPages((pages) => setSlot(pages, selected.page, selected.slot, null));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, view, selected, setPages]);

  const hasFiles = (event) => event.dataTransfer.types.includes("Files");

  const panelProps = {
    grids: {
      hint: picks.length
        ? "Drag to put them in order. They fill the book in this order."
        : "Click a grid to pick it.",
    },
    build: {
      hint: "Click one to paint with it, if it fits the canvas.",
      useLabel: "Paint with",
      canUse: canPaint,
      activeCode: activeBrush,
      onUse: setBrush,
    },
    book: {
      hint: "Click one to place it, or drag it onto a page.",
      useLabel: "Place",
      onUse: placeInBook,
    },
  }[view];

  return (
    <div
      className="editor"
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsDropping(false);
        }
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsDropping(false);
        setIsCropping(false);
        photo.choose(event.dataTransfer.files[0]);
      }}
    >
      <aside className="sidebar">
        <div className="sidebar__scroll">
          <h1 className="sidebar__title">Photo Tile</h1>
          <Choice
            label="View"
            options={VIEWS}
            value={view}
            onChange={setView}
          />

          <Section label="Photo">
            <button
              type="button"
              className={`photo${view === "grids" ? "" : " photo--small"}`}
              aria-label={photo.isSample ? "Choose a photo" : "Edit crop"}
              onClick={() =>
                photo.isSample ? fileInput.current.click() : setIsCropping(true)
              }
            >
              {src && <img className="photo__image" src={src.large} alt="" />}
              <span className="photo__hint">
                {photo.isSample ? "Drop a photo, or click" : photo.name}
              </span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                if (event.target.files[0]) photo.choose(event.target.files[0]);
                event.target.value = "";
              }}
            />
            {!photo.isSample && (
              <div className="photo-actions">
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => setIsCropping(true)}
                >
                  Edit crop
                </button>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => fileInput.current.click()}
                >
                  Replace
                </button>
                <button
                  type="button"
                  className="text-btn"
                  onClick={photo.reset}
                >
                  Remove
                </button>
              </div>
            )}
            {!photo.isSample && (
              <Button
                disabled={!photo.square || busy !== null}
                onClick={() =>
                  run("crop", () => exportCrop(photo.current, photo.crop))
                }
              >
                Export crop
              </Button>
            )}
          </Section>

          {view === "grids" && (
            <>
              <Section label="Grids up to">
                <Choice
                  label="Largest grid"
                  options={[1, 2, 3, 4].map((n) => [n, `${n}×${n}`])}
                  value={maxSize}
                  onChange={setMaxSize}
                />
              </Section>
              <Section label="Show">
                <Choice
                  label="Which grids"
                  options={[
                    ["balanced", "Balanced"],
                    ["every", "Every one"],
                  ]}
                  value={set}
                  onChange={setSet}
                />
                <p className="sidebar__note">
                  {set === "balanced"
                    ? "Each turn used evenly: once per 2×2, and once per row and column in a 3×3."
                    : "Every possible arrangement, repeats included."}
                </p>
                <Toggle
                  label="Mirror images too"
                  checked={flips}
                  onChange={setFlips}
                />
              </Section>
              <Section label="Per row">
                <Choice
                  label="Grids per row"
                  options={[1, 2, 3, 4].map((n) => [n, n])}
                  value={perRow}
                  onChange={setPerRow}
                />
              </Section>
            </>
          )}

          {view === "build" && (
            <>
              <Section label="Canvas">
                <Choice
                  label="Canvas size"
                  options={BUILD_SIZES.map((n) => [n, n])}
                  value={buildSize}
                  onChange={setBuildSize}
                />
                <div className="sidebar__pair">
                  <Button onClick={randomize}>Randomize</Button>
                  <Button onClick={() => setBuild(() => blank(buildSize))}>
                    Clear
                  </Button>
                </div>
              </Section>
              <Section label="Brush" meta={`${brushSize}×${brushSize}`}>
                <div className="brush">
                  <div className="brush__preview">
                    <TileView src={src} code={activeBrush} />
                  </div>
                  <Button
                    onClick={() =>
                      setBrush(toCode(rotateTile(toModes(activeBrush))))
                    }
                  >
                    Turn 90°
                  </Button>
                </div>
              </Section>
              {brushQueries.map((query) => (
                <Section key={query.size} label={`${query.size}×${query.size}`}>
                  <div className="brushes">
                    {listTiles(query).map((code) => (
                      <button
                        key={code}
                        type="button"
                        aria-label={`Paint with ${code}`}
                        aria-pressed={code === activeBrush}
                        className={`brushes__tile${
                          code === activeBrush ? " brushes__tile--active" : ""
                        }`}
                        onClick={() => setBrush(code)}
                      >
                        <TileView src={src} code={code} />
                      </button>
                    ))}
                  </div>
                </Section>
              ))}
            </>
          )}

          {view === "book" && (
            <>
              {selectedPage && (
                <Section
                  label={`Page ${selectedIndex + 1}`}
                  meta={`of ${book.pages.length}`}
                >
                  <Choice
                    label="Page layout"
                    options={layoutOptions}
                    value={selectedPage.layout}
                    onChange={(layout) => {
                      setPages((pages) =>
                        pages.map((p) =>
                          p.id === selectedPage.id ? withLayout(p, layout) : p
                        )
                      );
                      setSelected({ page: selectedPage.id, slot: null });
                    }}
                  />
                  <div className="sidebar__pair">
                    <Button
                      disabled={selectedIndex === 0}
                      onClick={() => movePage(selectedIndex, selectedIndex - 1)}
                    >
                      ← Earlier
                    </Button>
                    <Button
                      disabled={selectedIndex === book.pages.length - 1}
                      onClick={() => movePage(selectedIndex, selectedIndex + 1)}
                    >
                      Later →
                    </Button>
                    <Button
                      onClick={() =>
                        setPages((pages) =>
                          pages.toSpliced(
                            selectedIndex + 1,
                            0,
                            newPage(selectedPage.layout, selectedPage.slots)
                          )
                        )
                      }
                    >
                      Duplicate
                    </Button>
                    <Button
                      onClick={() => {
                        setPages((pages) =>
                          pages.filter((p) => p.id !== selectedPage.id)
                        );
                        setSelected(null);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                  {selectedCode && (
                    <div className="sidebar__pair">
                      <Button
                        onClick={() =>
                          setPages((pages) =>
                            setSlot(
                              pages,
                              selected.page,
                              selected.slot,
                              toCode(rotateTile(toModes(selectedCode)))
                            )
                          )
                        }
                      >
                        Turn grid
                      </Button>
                      <Button
                        onClick={() =>
                          setPages((pages) =>
                            setSlot(pages, selected.page, selected.slot, null)
                          )
                        }
                      >
                        Take off
                      </Button>
                    </div>
                  )}
                </Section>
              )}

              <Section label="New pages">
                <Choice
                  label="Layout for new pages"
                  options={layoutOptions}
                  value={book.layout}
                  onChange={(layout) => setBook({ layout })}
                />
                <Button disabled={!picks.length} onClick={fillBook}>
                  {book.pages.length ? "Refill from picks" : "Fill from picks"}
                </Button>
                <Button onClick={() => addPage()}>Add a page</Button>
              </Section>

              <Section label="Book">
                <Select
                  label="Size"
                  options={Object.entries(FORMATS).map(([k, f]) => [
                    k,
                    f.label,
                  ])}
                  value={book.format}
                  onChange={(value) => setBook({ format: value })}
                />
                <Slider
                  label="Margin"
                  min={0}
                  max={2}
                  step={0.05}
                  value={book.margin}
                  onChange={(margin) => setBook({ margin }, "margin")}
                  format={inches}
                />
                <Slider
                  label="Gap"
                  min={0}
                  max={1}
                  step={0.05}
                  value={book.gap}
                  onChange={(gap) => setBook({ gap }, "gap")}
                  format={inches}
                />
                <div className="papers" role="group" aria-label="Paper color">
                  {PAPERS.map((paper, i) => (
                    <button
                      key={paper}
                      type="button"
                      aria-label={["White", "Cream", "Black"][i] + " paper"}
                      aria-pressed={book.paper === paper}
                      className={`papers__swatch${
                        book.paper === paper ? " papers__swatch--active" : ""
                      }`}
                      style={{ background: paper }}
                      onClick={() => setBook({ paper })}
                    />
                  ))}
                </div>
                <Toggle
                  label="Grid codes under each"
                  checked={book.captions}
                  onChange={(captions) => setBook({ captions })}
                />
                <Toggle
                  label="Page numbers"
                  checked={book.numbers}
                  onChange={(numbers) => setBook({ numbers })}
                />
              </Section>

              <Section label="View">
                <Slider
                  label="Zoom"
                  min={140}
                  max={560}
                  step={10}
                  value={pageWidth}
                  onChange={setPageWidth}
                  format={(v) => `${Math.round((v / 300) * 100)}%`}
                />
              </Section>
            </>
          )}
        </div>

        <footer className="sidebar__footer">
          {view === "grids" && (
            <>
              <Select
                label="Export"
                options={[
                  ["all", "All columns"],
                  ...sizes.map((n) => [String(n), `${n}×${n} only`]),
                  ["picks", "My picks"],
                ]}
                value={activeTarget}
                onChange={setTarget}
              />
              <div className="sidebar__fields">
                <Select
                  label="As"
                  options={[
                    ["jpeg", "JPG"],
                    ["png", "PNG"],
                  ]}
                  value={format}
                  onChange={setFormat}
                />
                <Select
                  label="Px"
                  options={[600, 1200, 2400].map((n) => [n, n])}
                  value={side}
                  onChange={(value) => setSide(Number(value))}
                />
              </div>
              <Button
                primary
                disabled={cannotExport(LIMITS.zip)}
                onClick={() =>
                  run("zip", (canvas) =>
                    exportZip(canvas, exportCodes(), {
                      side,
                      format,
                      onProgress: (done) =>
                        setBusy(`zip ${done} of ${exportCount}`),
                    })
                  )
                }
              >
                {busy?.startsWith("zip ")
                  ? busy.slice(4)
                  : exportCount > LIMITS.zip
                    ? "Images (.zip)"
                    : `${exportCount} images (.zip)`}
              </Button>
              <div className="sidebar__pair">
                <Button
                  disabled={cannotExport(LIMITS.pdf)}
                  onClick={() =>
                    run("pdf", (canvas) =>
                      exportSheetPdf(canvas, exportCodes())
                    )
                  }
                >
                  Sheet .pdf
                </Button>
                <Button
                  disabled={cannotExport(LIMITS.png)}
                  onClick={() =>
                    run("png", (canvas) =>
                      exportSheetPng(canvas, exportCodes())
                    )
                  }
                >
                  Sheet .png
                </Button>
              </div>
              {exportCount > LIMITS.zip && (
                <p className="sidebar__note">
                  {exportCount.toLocaleString("en-US")} is too many for one
                  file. Pick the ones you want and export My picks.
                </p>
              )}
            </>
          )}
          {view === "build" && (
            <>
              <Button
                primary
                disabled={picks.includes(buildCode)}
                onClick={() => addPicks([buildCode])}
              >
                {picks.includes(buildCode) ? "In picks" : "Add to picks"}
              </Button>
              <Button
                disabled={!photo.square || busy !== null}
                onClick={() =>
                  run("tile", (canvas) => exportTile(canvas, buildCode))
                }
              >
                Download .png
              </Button>
            </>
          )}
          {view === "book" && (
            <Button
              primary
              disabled={!photo.square || busy !== null || !book.pages.length}
              onClick={() => run("book", (canvas) => exportBook(canvas, book))}
            >
              {busy === "book" ? "Saving…" : "Save book (.pdf)"}
            </Button>
          )}
          <div className="sidebar__history">
            <button
              type="button"
              className="text-btn"
              disabled={!canUndo}
              onClick={undo}
            >
              Undo
            </button>
            <button
              type="button"
              className="text-btn"
              disabled={!canRedo}
              onClick={redo}
            >
              Redo
            </button>
          </div>
        </footer>
      </aside>

      <main className="editor__main">
        {view === "grids" && (
          <div
            className="columns"
            style={{
              gridTemplateColumns: `repeat(${maxSize}, minmax(0, 1fr))`,
            }}
          >
            {queries.map((query) => (
              <Column
                key={`${query.size}-${set}-${flips}`}
                query={query}
                perRow={perRow}
                src={src}
                picked={new Set(picks)}
                onToggle={togglePick}
                onPickAll={addPicks}
              />
            ))}
          </div>
        )}
        {view === "build" && (
          <Builder
            code={buildCode}
            brush={activeBrush}
            src={src}
            onChange={(update) => setBuild(update, "paint")}
          />
        )}
        {view === "book" &&
          (book.pages.length ? (
            <BookView
              book={book}
              src={src}
              selected={selected}
              width={pageWidth}
              actions={bookActions}
            />
          ) : (
            <div className="empty">
              <h2 className="empty__title">No pages yet</h2>
              {picks.length ? (
                <>
                  <p>
                    Lay out your {picks.length} picks in order, then move things
                    around.
                  </p>
                  <Button primary onClick={fillBook}>
                    Fill from picks
                  </Button>
                </>
              ) : (
                <>
                  <p>Pick some grids first, and they’ll fill the pages.</p>
                  <Button primary onClick={() => setView("grids")}>
                    Go to grids
                  </Button>
                </>
              )}
            </div>
          ))}
        {isDropping && <div className="editor__drop">Drop a photo</div>}
        {notice && (
          <div className="editor__notice" role="alert">
            <span>{notice}</span>
            <button
              type="button"
              className="text-btn"
              onClick={() => setNotice(null)}
            >
              Dismiss
            </button>
          </div>
        )}
      </main>

      <PicksPanel
        picks={picks}
        src={src}
        inBook={new Set(book.pages.flatMap((page) => page.slots))}
        onRemove={togglePick}
        onDropBefore={dropOnPicks}
        onClear={() => setPicks(() => [])}
        {...panelProps}
      />

      {isCropping && photo.current && (
        <CropDialog
          photo={photo.current}
          initial={photo.crop}
          onDone={(crop) => {
            photo.setCrop(crop);
            setIsCropping(false);
          }}
          onExport={(crop) =>
            run("crop", () => exportCrop(photo.current, crop))
          }
          onClose={() => setIsCropping(false)}
        />
      )}
    </div>
  );
}

export default App;
