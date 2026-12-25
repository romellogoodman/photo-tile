export function Section({ label, meta, children }) {
  return (
    <section className="sidebar__section">
      <h2 className="sidebar__label">
        {label}
        {meta && <span className="sidebar__label-meta">{meta}</span>}
      </h2>
      {children}
    </section>
  );
}

export function Button({ primary, ...props }) {
  return (
    <button
      type="button"
      className={`sidebar__button${primary ? " sidebar__button--primary" : ""}`}
      {...props}
    />
  );
}

// options: [value, label] pairs
export function Choice({ label, options, value, onChange }) {
  return (
    <div
      className="sidebar__choice"
      role="group"
      aria-label={label}
      style={{
        gridTemplateColumns: `repeat(${options.length > 5 ? 4 : options.length}, 1fr)`,
      }}
    >
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          className={`sidebar__choice-btn${
            option === value ? " sidebar__choice-btn--active" : ""
          }`}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Select({ label, options, value, onChange }) {
  return (
    <label className="sidebar__field">
      <span className="sidebar__field-label">{label}</span>
      <select
        className="sidebar__select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Slider({ label, value, onChange, format = String, ...range }) {
  return (
    <label className="sidebar__field">
      <span className="sidebar__field-label">{label}</span>
      <input
        type="range"
        className="sidebar__slider"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        {...range}
      />
      <span className="sidebar__value">{format(value)}</span>
    </label>
  );
}

export function Toggle({ label, checked, onChange }) {
  return (
    <label className="sidebar__toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}
