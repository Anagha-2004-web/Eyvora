/**
 * Face-shape estimation from MediaPipe Face Landmarker points.
 *
 * Only geometric ratios are used. Camera frames and uploaded photos stay in
 * the browser; this module never uploads or stores an image. Saving the shape
 * result is opt-in and only writes a small record to localStorage.
 */

export const FACE_SHAPE_OPTIONS = ['Round', 'Oval', 'Square', 'Heart', 'Diamond', 'Oblong'];

export const FACE_SHAPE_KEY = 'eyvora_face_shape';

const IDEAL = {
  Round: { height: 1.18, jaw: 0.82, forehead: 0.84, cheekTemple: 1.02, chin: 0.58 },
  Oval: { height: 1.42, jaw: 0.78, forehead: 0.85, cheekTemple: 1.04, chin: 0.52 },
  Square: { height: 1.36, jaw: 0.9, forehead: 0.9, cheekTemple: 1.0, chin: 0.6 },
  Heart: { height: 1.4, jaw: 0.7, forehead: 0.93, cheekTemple: 0.98, chin: 0.42 },
  Diamond: { height: 1.42, jaw: 0.7, forehead: 0.8, cheekTemple: 1.14, chin: 0.45 },
  Oblong: { height: 1.65, jaw: 0.78, forehead: 0.84, cheekTemple: 1.03, chin: 0.52 },
};

const WEIGHTS = { height: 45, jaw: 100, forehead: 80, cheekTemple: 60, chin: 60 };

const EXPLANATIONS = {
  Round:
    'Your face length and jaw width suggest a rounded profile. Angular or rectangular frames add definition, while very round frames can echo the curve too strongly.',
  Oval:
    'Your proportions are balanced, which is why most frame shapes work. Keep the frame width close to your cheekbones so the natural balance stays intact.',
  Square:
    'A strong jaw and forehead define a square profile. Softer curves, oval lenses or a cat-eye lift counterbalance the angles.',
  Heart:
    'A wider brow with a narrower chin suggests a heart-shaped face. Frames with a little more presence at the top and a lighter bottom keep the balance even.',
  Diamond:
    'Prominent cheekbones with a narrower forehead and jaw suggest a diamond profile. Cat-eye, oval or rimless styles with brow detail soften the width at the cheeks.',
  Oblong:
    'A longer face suggests an oblong profile. Deeper frames and a little extra vertical height help break up the length.',
};

const POINTS = {
  top: 10,
  chin: 152,
  templeLeft: 127,
  templeRight: 356,
  cheekLeft: 234,
  cheekRight: 454,
  jawLeft: 172,
  jawRight: 397,
  chinLeft: 148,
  chinRight: 377,
  noseBridge: 168,
};

export function faceShapeExplanation(shape) {
  return EXPLANATIONS[shape] || EXPLANATIONS.Oval;
}

function distance(a, b, width, height) {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

function ratio(value, base) {
  if (!Number.isFinite(value) || !Number.isFinite(base) || base <= 0) return null;
  return value / base;
}

/**
 * @param {Array<{x:number,y:number}>} landmarks MediaPipe normalized landmarks
 * @param {number} width image/video pixel width
 * @param {number} height image/video pixel height
 * @returns {null | {shape:string, confidence:number, explanation:string, metrics:object}}
 */
export function classifyFaceShape(landmarks, width = 1, height = 1) {
  if (!Array.isArray(landmarks) || landmarks.length < 455) return null;
  const required = [
    POINTS.top, POINTS.chin, POINTS.templeLeft, POINTS.templeRight,
    POINTS.cheekLeft, POINTS.cheekRight, POINTS.jawLeft, POINTS.jawRight,
  ];
  if (required.some((index) => !landmarks[index])) return null;
  if (!(width > 0) || !(height > 0)) return null;

  const faceWidth = distance(landmarks[POINTS.cheekLeft], landmarks[POINTS.cheekRight], width, height);
  const faceHeight = distance(landmarks[POINTS.top], landmarks[POINTS.chin], width, height);
  const templeWidth = distance(landmarks[POINTS.templeLeft], landmarks[POINTS.templeRight], width, height);
  const jawWidth = distance(landmarks[POINTS.jawLeft], landmarks[POINTS.jawRight], width, height);
  const chinWidth = landmarks[POINTS.chinLeft] && landmarks[POINTS.chinRight]
    ? distance(landmarks[POINTS.chinLeft], landmarks[POINTS.chinRight], width, height)
    : faceWidth * 0.5;

  const metrics = {
    heightRatio: ratio(faceHeight, faceWidth),
    jawRatio: ratio(jawWidth, faceWidth),
    foreheadRatio: ratio(templeWidth, faceWidth),
    cheekTempleRatio: ratio(faceWidth, templeWidth),
    chinRatio: ratio(chinWidth, faceWidth),
    faceWidth,
    faceHeight,
  };

  if (Object.values(metrics).some((value) => !Number.isFinite(value))) return null;
  // Reject extreme readings (head turned away, bad crop, partial face).
  if (metrics.heightRatio < 0.95 || metrics.heightRatio > 2.1) return null;
  if (metrics.jawRatio < 0.45 || metrics.jawRatio > 1.1) return null;
  if (metrics.foreheadRatio < 0.5 || metrics.foreheadRatio > 1.15) return null;

  const scored = Object.entries(IDEAL)
    .map(([shape, ideal]) => {
      let score = 0;
      score += Math.abs(metrics.heightRatio - ideal.height) * WEIGHTS.height;
      score += Math.abs(metrics.jawRatio - ideal.jaw) * WEIGHTS.jaw;
      score += Math.abs(metrics.foreheadRatio - ideal.forehead) * WEIGHTS.forehead;
      score += Math.abs(metrics.cheekTempleRatio - ideal.cheekTemple) * WEIGHTS.cheekTemple;
      score += Math.abs(metrics.chinRatio - ideal.chin) * WEIGHTS.chin;
      return { shape, score };
    })
    .sort((a, b) => a.score - b.score);

  const best = scored[0];
  const second = scored[1] || { score: best.score + 10 };
  const gap = Math.max(0, second.score - best.score);
  const confidence = Math.max(58, Math.min(95, Math.round(58 + gap * 1.7)));

  return {
    shape: best.shape,
    confidence,
    explanation: EXPLANATIONS[best.shape],
    confidenceLabel: confidence >= 78 ? 'High' : confidence >= 66 ? 'Medium' : 'Low',
    metrics,
  };
}

export function saveFaceShape(result) {
  if (!result?.shape) return;
  try {
    localStorage.setItem(FACE_SHAPE_KEY, JSON.stringify({
      shape: result.shape,
      confidence: result.confidence ?? 100,
      explanation: result.explanation || faceShapeExplanation(result.shape),
      source: result.source || 'detected',
      consent: true,
      updatedAt: new Date().toISOString(),
    }));
  } catch {
    /* localStorage unavailable: the result simply stays in memory */
  }
}

export function loadFaceShape() {
  try {
    const raw = localStorage.getItem(FACE_SHAPE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.shape || !FACE_SHAPE_OPTIONS.includes(parsed.shape)) return null;
    return {
      shape: parsed.shape,
      confidence: Number(parsed.confidence) || 70,
      explanation: parsed.explanation || faceShapeExplanation(parsed.shape),
      source: parsed.source || 'detected',
      consent: Boolean(parsed.consent),
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return null;
  }
}

export function clearFaceShape() {
  try {
    localStorage.removeItem(FACE_SHAPE_KEY);
  } catch {
    /* noop */
  }
}
