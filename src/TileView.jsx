import { rotationFor } from "@/tiles";

export function Tile({ src, mode }) {
  return (
    <div
      className="tile"
      style={{
        backgroundImage: `url("${src}")`,
        transform: `rotate(${rotationFor(mode)}deg)`,
      }}
    />
  );
}

export function ModeGrid({ src, modes, className = "", cellProps }) {
  return (
    <div
      className={`grid ${className}`}
      style={{ gridTemplateColumns: `repeat(${modes.length}, 1fr)` }}
    >
      {modes.flatMap((row, r) =>
        row.map((mode, c) => (
          <div key={`${r}-${c}`} className="grid__cell" {...cellProps?.(r, c)}>
            <Tile src={src} mode={mode} />
          </div>
        ))
      )}
    </div>
  );
}
