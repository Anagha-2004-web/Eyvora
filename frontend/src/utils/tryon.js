// Face-mesh landmarks used to place the try-on overlay.
// 33/133  = the two corners of one eye, 263/362 = the corners of the other.
// 234/454 = cheekbones, a stable reference for the width of the face.
export const EYE_A_OUTER = 33;
export const EYE_A_INNER = 133;
export const EYE_B_INNER = 362;
export const EYE_B_OUTER = 263;
export const CHEEK_A = 234;
export const CHEEK_B = 454;

/**
 * Convert FaceMesh landmarks into the canvas transform for the overlay.
 *
 * The anchor is the midpoint between the two eye centres (not the eye corners
 * or the iris), so the frame stays glued to the face while the eyes move. The
 * angle comes from the same two eye centres, ordered left-to-right in canvas
 * space, which makes mirroring automatic and prevents a 180-degree flip.
 *
 * Returns null when the required landmarks are missing.
 */
export function computeGlassesTransform(landmarks, width, height, { mirror = false } = {}) {
  if (!landmarks || landmarks.length === 0) return null;
  if ([EYE_A_OUTER, EYE_A_INNER, EYE_B_INNER, EYE_B_OUTER].some((index) => !landmarks[index])) {
    return null;
  }

  const toPoint = (point) => ({
    x: (mirror ? 1 - point.x : point.x) * width,
    y: point.y * height,
  });
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  const eyeA = midpoint(toPoint(landmarks[EYE_A_OUTER]), toPoint(landmarks[EYE_A_INNER]));
  const eyeB = midpoint(toPoint(landmarks[EYE_B_OUTER]), toPoint(landmarks[EYE_B_INNER]));

  // Mirroring changes which eye is visually on the left, so order the pair by
  // canvas position. This keeps the rotation correct in selfie view.
  const [eyeLeft, eyeRight] = eyeA.x <= eyeB.x ? [eyeA, eyeB] : [eyeB, eyeA];

  const centerX = (eyeLeft.x + eyeRight.x) / 2;
  const centerY = (eyeLeft.y + eyeRight.y) / 2;
  const eyeSpan = distance(eyeLeft, eyeRight);
  const angle = Math.atan2(eyeRight.y - eyeLeft.y, eyeRight.x - eyeLeft.x);

  let faceWidth = 0;
  if (landmarks[CHEEK_A] && landmarks[CHEEK_B]) {
    faceWidth = distance(toPoint(landmarks[CHEEK_A]), toPoint(landmarks[CHEEK_B]));
  }
  if (!Number.isFinite(faceWidth) || faceWidth <= 0) faceWidth = eyeSpan * 2.2;

  return { centerX, centerY, eyeSpan, faceWidth, angle };
}
