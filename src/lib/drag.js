// What is being dragged travels as JSON under a type of its own, so a target
// can tell a tile from a page before it is dropped.
export const TILE = "application/x-photo-tile";
export const PAGE = "application/x-photo-tile-page";

export function dragSource(type, data) {
  return {
    draggable: true,
    onDragStart: (event) => {
      event.stopPropagation();
      event.dataTransfer.setData(type, JSON.stringify(data));
      event.dataTransfer.effectAllowed = "move";
    },
  };
}

// handlers: { [type]: (data) => void }
export function dropTarget(handlers) {
  const typeOf = (event) =>
    Object.keys(handlers).find((t) => event.dataTransfer.types.includes(t));
  const mark = (event, on) =>
    event.currentTarget.toggleAttribute("data-over", on);
  return {
    onDragOver: (event) => {
      if (!typeOf(event)) return;
      event.preventDefault();
      event.stopPropagation();
      mark(event, true);
    },
    onDragLeave: (event) => mark(event, false),
    onDrop: (event) => {
      mark(event, false);
      const type = typeOf(event);
      if (!type) return;
      event.preventDefault();
      event.stopPropagation();
      handlers[type](JSON.parse(event.dataTransfer.getData(type)));
    },
  };
}
