import { useCallback, useEffect, useReducer } from "react";
import { normalizeDoc } from "@/lib/book";

const KEY = "photo-tile:doc";
const HISTORY = 100;
const BURST_MS = 800;

function load() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    // Start fresh
  }
  return { doc: normalizeDoc(saved), past: [], future: [], key: null, at: 0 };
}

function reducer(state, action) {
  const { doc, past, future } = state;
  if (action.type === "undo") {
    if (!past.length) return state;
    return {
      doc: past.at(-1),
      past: past.slice(0, -1),
      future: [doc, ...future],
      key: null,
      at: 0,
    };
  }
  if (action.type === "redo") {
    if (!future.length) return state;
    return {
      doc: future[0],
      past: [...past, doc],
      future: future.slice(1),
      key: null,
      at: 0,
    };
  }
  const next = action.updater(doc);
  if (next === doc) return state;
  const isBurst =
    action.key && action.key === state.key && action.at - state.at < BURST_MS;
  return {
    doc: next,
    past: isBurst ? past : [...past, doc].slice(-HISTORY),
    future: [],
    key: action.key,
    at: action.at,
  };
}

// The picks, the book and the built canvases, saved as they change and undoable. Pass commit a key
// for sliders, so one drag is one undo step.
export function useDoc() {
  const [state, dispatch] = useReducer(reducer, null, load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.doc));
    } catch {
      // Still works for this visit
    }
  }, [state.doc]);

  const commit = useCallback(
    (updater, key = null) =>
      dispatch({ type: "commit", updater, key, at: Date.now() }),
    []
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  return {
    doc: state.doc,
    commit,
    undo,
    redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
