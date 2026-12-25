import { useEffect, useState } from "react";

// State that survives a reload, when the saved value still makes sense
export function useSetting(name, initial, isValid) {
  const key = `photo-tile:${name}`;
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved !== null && isValid(saved)) return saved;
    } catch {
      // Use the default
    }
    return initial;
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Still works for this visit
    }
  }, [key, value]);

  return [value, setValue];
}
