import { isFlipped, rotationFor, toModes } from "@/lib/tiles";

function Photo({ url, mode }) {
  return (
    <div
      className="tile__photo"
      style={{
        backgroundImage: url ? `url("${url}")` : undefined,
        transform: `rotate(${rotationFor(mode)}deg)${
          isFlipped(mode) ? " scaleX(-1)" : ""
        }`,
      }}
    />
  );
}

// src: the photo at three sizes. Small cells use a small copy, because
// browsers shrink a big background roughly and it comes out speckled.
export default function TileView({ src, code, cellProps }) {
  const modes = toModes(code);
  const url =
    src && [src.large, src.medium, src.small][Math.min(modes.length, 3) - 1];
  return (
    <div
      className="tile"
      style={{ gridTemplateColumns: `repeat(${modes.length}, 1fr)` }}
    >
      {modes.flatMap((row, r) =>
        row.map((mode, c) => (
          <div key={`${r}-${c}`} className="tile__cell" {...cellProps?.(r, c)}>
            <Photo url={url} mode={mode} />
          </div>
        ))
      )}
    </div>
  );
}
