import { useEffect, useRef, useState } from "react";
import { FULL_CROP, clampCrop, isCrop } from "@/lib/crop";
import {
  cropSquare,
  loadImage,
  recallPhoto,
  releaseSquare,
  rememberPhoto,
} from "@/lib/photo";
import { useSetting } from "@/lib/useSetting";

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
  const [crop, setCrop] = useSetting("crop", FULL_CROP, isCrop);
  const [square, setSquare] = useState(null);
  const latest = useRef(0);

  async function open(file, startCrop = FULL_CROP) {
    const turn = ++latest.current;
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      if (turn !== latest.current) {
        URL.revokeObjectURL(url);
        return false;
      }
      const next = {
        file,
        img,
        url,
        w: img.naturalWidth || 1,
        h: img.naturalHeight || 1,
        isVector: file.type === "image/svg+xml",
        isSample: file === SAMPLE,
      };
      setPhoto(next);
      setCrop(clampCrop(next, startCrop));
      return true;
    } catch {
      URL.revokeObjectURL(url);
      onError(
        `${file.name} couldn't be opened. Try a JPG or PNG; most browsers can't read HEIC.`
      );
      return false;
    }
  }

  useEffect(() => {
    recallPhoto().then(async (file) => {
      if (latest.current > 0) return;
      if (!file || !(await open(file, crop))) open(SAMPLE);
    });
    // Only on the first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!photo) return;
    let isStale = false;
    cropSquare(photo, crop).then(
      (next) => {
        if (isStale) releaseSquare(next);
        else setSquare(next);
      },
      (error) => onError(error.message)
    );
    return () => {
      isStale = true;
    };
  }, [photo, crop, onError]);

  useEffect(() => {
    if (!square) return;
    return () => releaseSquare(square);
  }, [square]);

  return {
    current: photo,
    name: photo?.file.name,
    isSample: photo?.isSample ?? true,
    square,
    crop,
    setCrop,
    choose: async (file) => {
      if (await open(file)) rememberPhoto(file);
    },
    reset: () => {
      open(SAMPLE);
      rememberPhoto(null);
    },
  };
}
