import { useEffect, useState } from "react";
import TileView from "@/components/TileView";
import { placeTile, sizeOf, toCode, toModes } from "@/lib/tiles";

// A canvas you paint with any smaller tile. Hovering shows where it will land.
export default function Builder({ code, brush, src, onChange }) {
  const [hover, setHover] = useState(null);
  const [isPainting, setIsPainting] = useState(false);
  const k = sizeOf(brush);

  useEffect(() => {
    const stop = () => setIsPainting(false);
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  const paint = (r, c) =>
    onChange((current) =>
      toCode(placeTile(toModes(current), toModes(brush), r, c))
    );

  const isUnderBrush = (r, c) =>
    hover &&
    Math.floor(r / k) === Math.floor(hover.r / k) &&
    Math.floor(c / k) === Math.floor(hover.c / k);

  return (
    <div className="builder">
      <div className="builder__canvas" onPointerLeave={() => setHover(null)}>
        <TileView
          src={src}
          code={code}
          cellProps={(r, c) => ({
            className: `tile__cell${
              isUnderBrush(r, c) ? " tile__cell--target" : ""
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
  );
}
