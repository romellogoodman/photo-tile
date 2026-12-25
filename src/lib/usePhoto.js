import { useEffect, useRef, useState } from "react";
import {
  cropSquare,
  loadImage,
  recallPhoto,
  releaseSquare,
  rememberPhoto,
} from "@/lib/photo";

// A quarter circle in one corner, so each orientation reads differently
const SAMPLE = new File(
  [
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">' +
      '<rect width="100" height="100" fill="#f4f1ea"/>' +
      '<path d="M0 0 H100 A100 100 0 0 1 0 100 Z" fill="#1c1c1c"/>' +
      "</svg>",
  ],
  "Sample shape",
  { type: "image/svg+xml" }
);

// The current photo and its square crop: `square.urls` for the screen,
// `square.canvas` at full size for exports.
export function usePhoto(onError) {
  const [photo, setPhoto] = useState(null);
  const [position, setPosition] = useState(0.5);
  const [square, setSquare] = useState(null);
  const latest = useRef(0);

  async function open(file) {
    const turn = ++latest.current;
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (turn !== latest.current) return false;
      setPosition(0.5);
      setPhoto({ file, img, isSample: file === SAMPLE });
      return true;
    } catch {
      onError(
        `${file.name} couldn't be opened. Try a JPG or PNG; most browsers can't read HEIC.`
      );
      return false;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  useEffect(() => {
    recallPhoto().then(async (file) => {
      if (latest.current > 0) return;
      if (!file || !(await open(file))) open(SAMPLE);
    });
    // Only on the first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!photo) return;
    let isStale = false;
    cropSquare(photo.img, position, photo.file.type === "image/svg+xml").then(
      (next) => {
        if (isStale) releaseSquare(next);
        else setSquare(next);
      },
      (error) => onError(error.message)
    );
    return () => {
      isStale = true;
    };
  }, [photo, position, onError]);

  useEffect(() => {
    if (!square) return;
    return () => releaseSquare(square);
  }, [square]);

  return {
    name: photo?.file.name,
    isSample: photo?.isSample ?? true,
    square,
    position,
    setPosition,
    choose: async (file) => {
      if (await open(file)) rememberPhoto(file);
    },
    reset: () => {
      open(SAMPLE);
      rememberPhoto(null);
    },
  };
}
