/**
 * Automatic frame-size recommendation from face measurements.
 *
 * The recommendation is computed from the face width (cheekbone-to-cheekbone)
 * detected by MediaPipe Face Landmarker, expressed as a fraction of the image
 * width so it is independent of camera resolution. Because a photo has no
 * physical scale, the result is an approximate fit suggestion only — not a
 * guaranteed medical or optical measurement.
 *
 * Standard spectacle size categories (lens width):
 *   XS ≤ 49 mm   S 50-52 mm   M 53-55 mm   L 56-58 mm   XL ≥ 59 mm
 */
export const SIZE_CATEGORIES = ['XS', 'S', 'M', 'L', 'XL'];

const SIZE_LABELS = {
  XS: 'Extra Small',
  S: 'Small',
  M: 'Medium',
  L: 'Large',
  XL: 'Extra Large',
};

const SIZE_MM = {
  XS: '≤ 49 mm lens',
  S: '50–52 mm lens',
  M: '53–55 mm lens',
  L: '56–58 mm lens',
  XL: '≥ 59 mm lens',
};

/**
 * Map a detected face-width ratio (face width / image width) to a size
 * category. Ratios are calibrated for a front-facing headshot where the face
 * occupies a natural share of the frame.
 */
export function recommendSize(faceWidth, imageWidth) {
  if (!faceWidth || !imageWidth || faceWidth <= 0 || imageWidth <= 0) {
    return null;
  }
  const ratio = faceWidth / imageWidth;
  if (ratio < 0.30) return 'XS';
  if (ratio < 0.38) return 'S';
  if (ratio < 0.45) return 'M';
  if (ratio < 0.52) return 'L';
  return 'XL';
}

export function sizeLabel(size) {
  return SIZE_LABELS[size] || size;
}

/**
 * Normalise a product's `spec.frameSize` into a list of selectable sizes.
 *
 * A frame may advertise several comma-separated sizes ("M, L, XL"). When a
 * product has no size configuration, fall back to the standard XS–XL ladder so
 * the fit picker is always usable and the try-on recommendation always has a
 * matching option. Callers get a fresh array so they can sort/copy freely.
 */
export function parseFrameSizes(frameSize) {
  const parsed = String(frameSize || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parsed.length ? parsed : [...SIZE_CATEGORIES];
}

/** True when the product explicitly lists one or more sizes. */
export function hasConfiguredSizes(frameSize) {
  return String(frameSize || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean).length > 0;
}

export function sizeMm(size) {
  return SIZE_MM[size] || '';
}

export const RECOMMENDED_SIZE_KEY = 'eyvora_recommended_size';

export function loadRecommendedSize() {
  try {
    const raw = localStorage.getItem(RECOMMENDED_SIZE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveRecommendedSize({ size, confidence, faceWidth, imageWidth, updatedAt }) {
  try {
    localStorage.setItem(
      RECOMMENDED_SIZE_KEY,
      JSON.stringify({ size, confidence, faceWidth, imageWidth, updatedAt }),
    );
  } catch {
    /* localStorage unavailable: recommendation is ephemeral */
  }
}

export function clearRecommendedSize() {
  try {
    localStorage.removeItem(RECOMMENDED_SIZE_KEY);
  } catch {
    /* noop */
  }
}
