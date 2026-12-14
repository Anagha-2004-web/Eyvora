/**
 * Automatic frame-size recommendation from face measurements.
 *
 * A single photo has no absolute scale, so we need one real anatomical
 * reference to turn pixels into millimetres. The distance between the pupils
 * (interpupillary distance, IPD) is the most stable reference on a face: it
 * barely changes with expression or head tilt, and it is visible in every
 * front-facing shot.
 *
 * We measure the ratio between the cheekbone width and the pupil distance,
 * then convert it to millimetres using an average adult IPD of 63 mm. Because
 * the calculation is a *ratio*, it is independent of camera resolution and how
 * close the customer sits to the lens — the old implementation used the face's
 * share of the image width, which is why it reported XS for almost everyone.
 *
 * The result is still an estimate, not an optical measurement. People with an
 * unusually narrow or wide IPD should confirm the size in person.
 *
 * Standard spectacle size categories (lens width):
 *   XS ≤ 49 mm   S 50-52 mm   M 53-55 mm   L 56-58 mm   XL ≥ 59 mm
 */
export const SIZE_CATEGORIES = ['XS', 'S', 'M', 'L', 'XL'];

/** Average adult interpupillary distance in millimetres. */
export const ASSUMED_IPD_MM = 63;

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
 * Convert a measured cheekbone width and pupil distance (both in the same
 * pixel space) into an estimated physical face width in millimetres.
 */
export function estimateFaceWidthMm(faceWidthPx, ipdPx) {
  if (!(faceWidthPx > 0) || !(ipdPx > 0)) return null;
  return (faceWidthPx / ipdPx) * ASSUMED_IPD_MM;
}

/**
 * Map an estimated face width in millimetres to a frame size category.
 *
 * A frame is normally a little wider than the cheekbones, so these thresholds
 * describe the face, not the frame's total width. They follow common optical
 * size guides (XS < 122 mm, S 122-130, M 131-138, L 139-147, XL 148+), which
 * is why a genuinely large face now maps to L or XL instead of XS.
 */
export function sizeFromFaceWidthMm(faceWidthMm) {
  if (!Number.isFinite(faceWidthMm) || faceWidthMm <= 0) return null;
  if (faceWidthMm < 122) return 'XS';
  if (faceWidthMm < 131) return 'S';
  if (faceWidthMm < 139) return 'M';
  if (faceWidthMm < 148) return 'L';
  return 'XL';
}

/**
 * Recommend a frame size from the cheekbone width and pupil distance detected
 * by MediaPipe. Both arguments must be in the same pixel space.
 */
export function recommendSize(faceWidthPx, ipdPx) {
  const mm = estimateFaceWidthMm(faceWidthPx, ipdPx);
  return mm == null ? null : sizeFromFaceWidthMm(mm);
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

/**
 * Bump this whenever the measurement maths changes. Older cached results were
 * based on the face's share of the image width and could be wildly wrong, so
 * they must never be trusted by the product page or cart.
 */
export const RECOMMENDATION_VERSION = 2;

export function loadRecommendedSize() {
  try {
    const raw = localStorage.getItem(RECOMMENDED_SIZE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.version !== RECOMMENDATION_VERSION) {
      localStorage.removeItem(RECOMMENDED_SIZE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveRecommendedSize({
  size,
  confidence,
  faceWidth,
  imageWidth,
  faceWidthMm,
  ipd,
  updatedAt,
}) {
  try {
    localStorage.setItem(
      RECOMMENDED_SIZE_KEY,
      JSON.stringify({
        version: RECOMMENDATION_VERSION,
        size,
        confidence,
        faceWidth,
        imageWidth,
        faceWidthMm,
        ipd,
        updatedAt,
      }),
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
