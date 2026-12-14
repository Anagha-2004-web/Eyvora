/**
 * Virtual try-on fit feedback.
 *
 * Works from the same MediaPipe landmarks used to place the frame. It compares
 * the rendered frame geometry with the face geometry and returns a qualitative
 * rating plus specific, human-readable reasons.
 *
 * This is a visual estimate from a camera, never an optical measurement.
 */

export const RATING_META = {
  'Very Good': { tone: 'success', summary: 'This frame sits naturally on your face with balanced proportions.' },
  Good: { tone: 'good', summary: 'A solid fit overall, with one or two small areas to check.' },
  Average: { tone: 'accent', summary: 'Wearable, but the proportions are not ideal on this face.' },
  'Not Recommended': { tone: 'danger', summary: 'This frame is unlikely to sit comfortably as shown.' },
};

const DISCLAIMER =
  'Estimated from camera landmarks and the selected frame, not an optical measurement. '
  + 'Comfort, bridge fit and temple pressure should be confirmed in person.';

const TOP = 10;
const CHIN = 152;
const TEMPLE_LEFT = 127;
const TEMPLE_RIGHT = 356;
const CHEEK_LEFT = 234;
const CHEEK_RIGHT = 454;
const JAW_LEFT = 172;
const JAW_RIGHT = 397;
const NOSE_BRIDGE = 168;

function distance(a, b, width, height) {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function reason(key, label, status, detail) {
  return { key, label, tone: status, detail };
}

function parseSizes(frameSize) {
  return String(frameSize || '')
    .split(',')
    .map((size) => size.trim().toUpperCase())
    .filter(Boolean);
}

/**
 * @param {object} input
 * @param {{centerX:number,centerY:number,drawY:number,eyeSpan:number,faceWidth:number,angle:number}} input.transform
 * @param {Array<{x:number,y:number}>} input.landmarks
 * @param {number} input.width
 * @param {number} input.height
 * @param {object|null} input.product
 * @param {number} input.scaleAdj
 * @param {{width:number,height:number}|null} input.overlaySource
 * @param {{stable:boolean}} input.tracking
 * @param {string|null} input.recommendedSize
 */
export function analyzeTryOnFit({
  transform,
  landmarks,
  width,
  height,
  product,
  scaleAdj = 1,
  overlaySource,
  tracking,
  recommendedSize = null,
}) {
  const notReliable = (message) => ({
    reliable: false,
    rating: null,
    tone: '',
    score: null,
    summary: message,
    reasons: [],
    disclaimer: DISCLAIMER,
  });

  if (!transform || !tracking?.stable) {
    return notReliable('Hold still and keep your face fully in the frame to get fit feedback.');
  }
  if (!(width > 0) || !(height > 0)) {
    return notReliable('Waiting for a stable camera frame.');
  }
  if (!Array.isArray(landmarks) || landmarks.length < 455) {
    return notReliable('Move a little closer so the whole face is visible.');
  }
  if (!overlaySource) {
    return notReliable('The frame preview is still loading. Fit feedback will appear shortly.');
  }

  const required = [TOP, CHIN, TEMPLE_LEFT, TEMPLE_RIGHT, CHEEK_LEFT, CHEEK_RIGHT, JAW_LEFT, JAW_RIGHT];
  if (required.some((index) => !landmarks[index])) {
    return notReliable('Keep your full face in view for accurate feedback.');
  }

  const faceFill = transform.faceWidth / width;
  if (faceFill < 0.16) {
    return notReliable('Move a little closer to the camera so your face fills more of the frame.');
  }
  if (faceFill > 0.9) {
    return notReliable('Move back slightly so your whole face is visible.');
  }

  const faceWidth = transform.faceWidth;
  const faceHeight = distance(landmarks[TOP], landmarks[CHIN], width, height);
  const templeWidth = distance(landmarks[TEMPLE_LEFT], landmarks[TEMPLE_RIGHT], width, height);
  const jawWidth = distance(landmarks[JAW_LEFT], landmarks[JAW_RIGHT], width, height);
  if (![faceWidth, faceHeight, templeWidth, jawWidth].every((value) => Number.isFinite(value) && value > 0)) {
    return notReliable('Face measurements are unclear. Adjust the lighting and try again.');
  }

  const specScale = Number(product?.spec?.tryOnScale || 1);
  const drawWidth = Math.max(faceWidth * 1.03 * specScale * scaleAdj, 1);
  const aspect = overlaySource.height && overlaySource.width
    ? overlaySource.height / overlaySource.width
    : 0.38;
  const drawHeight = drawWidth * aspect;
  const drawY = transform.drawY ?? transform.centerY;

  const reasons = [];
  const details = [];
  let penalties = 0;

  // 1. Width ---------------------------------------------------------------
  const frameToCheek = drawWidth / faceWidth;
  const widthDeviation = Math.abs(frameToCheek - 1.03);
  let widthTone = 'good';
  if (frameToCheek < 0.9) {
    widthTone = 'bad';
    details.push('Frame width is too narrow for your cheekbones.');
  } else if (frameToCheek < 0.96) {
    widthTone = 'warn';
    details.push('Frame is slightly narrow at the cheekbones.');
  } else if (frameToCheek > 1.2) {
    widthTone = 'bad';
    details.push('Frame is noticeably wider than your face.');
  } else if (frameToCheek > 1.1) {
    widthTone = 'warn';
    details.push('Frame runs a little wide at the cheekbones.');
  } else {
    details.push('Frame width is balanced against your cheekbones.');
  }
  penalties += Math.min(20, widthDeviation * 95);
  reasons.push(reason('width', 'Width',
    widthTone === 'good' ? 'good' : widthTone,
    details[details.length - 1]));

  // 2. Eye alignment --------------------------------------------------------
  const eyeRatio = transform.eyeSpan / drawWidth;
  const eyeDeviation = Math.abs(eyeRatio - 0.59);
  penalties += Math.min(18, eyeDeviation * 78);
  let eyeTone = 'good';
  let eyeDetail = 'Your eyes sit comfortably inside the lens openings.';
  if (eyeRatio < 0.44) {
    eyeTone = 'bad';
    eyeDetail = 'Lenses look too wide for your eyes.';
  } else if (eyeRatio < 0.5) {
    eyeTone = 'warn';
    eyeDetail = 'Lenses are a little wide relative to your eyes.';
  } else if (eyeRatio > 0.74) {
    eyeTone = 'bad';
    eyeDetail = 'Frame looks too narrow for your eye spacing.';
  } else if (eyeRatio > 0.68) {
    eyeTone = 'warn';
    eyeDetail = 'Frame is a little narrow across the eyes.';
  }
  reasons.push(reason('eyes', 'Eye alignment', eyeTone, eyeDetail));

  // 3. Bridge ---------------------------------------------------------------
  const nose = landmarks[NOSE_BRIDGE];
  const bridgeGap = nose
    ? (drawY - nose.y * height) / faceWidth
    : (drawY - transform.centerY) / faceWidth;
  const bridgeDeviation = Math.abs(bridgeGap - 0.02);
  penalties += Math.min(15, bridgeDeviation * 100);
  let bridgeTone = 'good';
  let bridgeDetail = 'The bridge sits close to your natural nose bridge.';
  if (bridgeGap < -0.11) {
    bridgeTone = 'bad';
    bridgeDetail = 'The frame bridge sits too high on your nose.';
  } else if (bridgeGap < -0.05) {
    bridgeTone = 'warn';
    bridgeDetail = 'The bridge sits slightly high.';
  } else if (bridgeGap > 0.18) {
    bridgeTone = 'bad';
    bridgeDetail = 'The frame bridge sits too low on your nose.';
  } else if (bridgeGap > 0.12) {
    bridgeTone = 'warn';
    bridgeDetail = 'The bridge sits slightly low.';
  }
  reasons.push(reason('bridge', 'Bridge', bridgeTone, bridgeDetail));

  // 4. Proportions ---------------------------------------------------------
  const heightRatio = drawHeight / faceHeight;
  const proportionDeviation = Math.abs(heightRatio - 0.27);
  penalties += Math.min(12, proportionDeviation * 62);
  let proportionTone = 'good';
  let proportionDetail = 'Frame height is proportionate to your face length.';
  if (heightRatio > 0.4) {
    proportionTone = 'bad';
    proportionDetail = 'Frame looks too deep vertically for your face length.';
  } else if (heightRatio > 0.34) {
    proportionTone = 'warn';
    proportionDetail = 'Frame is slightly deep vertically.';
  } else if (heightRatio < 0.1) {
    proportionTone = 'bad';
    proportionDetail = 'Frame is too shallow for your face length.';
  } else if (heightRatio < 0.14) {
    proportionTone = 'warn';
    proportionDetail = 'Frame is slightly shallow vertically.';
  }
  reasons.push(reason('proportions', 'Proportions', proportionTone, proportionDetail));

  // 5. Facial balance -------------------------------------------------------
  const frameToJaw = drawWidth / jawWidth;
  const balanceDeviation = Math.abs(frameToJaw - 1.32);
  penalties += Math.min(12, balanceDeviation * 55);
  let balanceTone = 'good';
  let balanceDetail = 'Frame width balances your jawline.';
  if (frameToJaw < 1.12) {
    balanceTone = 'bad';
    balanceDetail = 'Frame is narrower than your jaw, which unbalances the face.';
  } else if (frameToJaw < 1.22) {
    balanceTone = 'warn';
    balanceDetail = 'Frame is slightly narrow against your jawline.';
  } else if (frameToJaw > 1.55) {
    balanceTone = 'bad';
    balanceDetail = 'Frame overwhelms your jawline.';
  } else if (frameToJaw > 1.44) {
    balanceTone = 'warn';
    balanceDetail = 'Frame is a little wide against your jawline.';
  }
  reasons.push(reason('balance', 'Facial balance', balanceTone, balanceDetail));

  // 6. Temples / ears -------------------------------------------------------
  const frameToTemple = drawWidth / templeWidth;
  const templeDeviation = Math.abs(frameToTemple - 1.12);
  penalties += Math.min(12, templeDeviation * 50);
  let templeTone = 'good';
  let templeDetail = 'Temple width looks comfortable against your head.';
  if (frameToTemple > 1.35) {
    templeTone = 'bad';
    templeDetail = 'Temples may press against the sides of your head.';
  } else if (frameToTemple > 1.26) {
    templeTone = 'warn';
    templeDetail = 'Temples could feel tight at the sides.';
  } else if (frameToTemple < 0.96) {
    templeTone = 'bad';
    templeDetail = 'Frame is narrower than your temples and may slide.';
  } else if (frameToTemple < 1.02) {
    templeTone = 'warn';
    templeDetail = 'Frame may sit slightly loose at the temples.';
  }
  reasons.push(reason('temples', 'Temples & ears', templeTone, templeDetail));

  // 7. Overall position -----------------------------------------------------
  const faceCenterX = ((landmarks[CHEEK_LEFT].x + landmarks[CHEEK_RIGHT].x) / 2) * width;
  const horizontalOffset = Math.abs(transform.centerX - faceCenterX) / faceWidth;
  const verticalOffset = Math.abs((drawY - transform.centerY) / faceWidth);
  const positionDeviation = horizontalOffset * 2 + verticalOffset;
  penalties += Math.min(12, positionDeviation * 180);
  let positionTone = 'good';
  let positionDetail = 'The frame is centred on your face.';
  if (positionDeviation > 0.14) {
    positionTone = 'bad';
    positionDetail = 'The frame sits noticeably off-centre.';
  } else if (positionDeviation > 0.06) {
    positionTone = 'warn';
    positionDetail = 'The frame is slightly off-centre.';
  }
  reasons.push(reason('position', 'Overall position', positionTone, positionDetail));

  // Size guidance when the catalogue lists sizes and the user has a saved
  // recommendation. This is additive, not a replacement for the geometric fit.
  const listedFrameSize = product?.spec?.frameSize || product?.frameSize;
  if (recommendedSize && listedFrameSize) {
    const sizes = parseSizes(listedFrameSize);
    if (sizes.length && !sizes.includes(String(recommendedSize).toUpperCase())) {
      penalties += 7;
      const widthReason = reasons.find((item) => item.key === 'width');
      if (widthReason) {
        widthReason.tone = widthReason.tone === 'good' ? 'warn' : widthReason.tone;
        widthReason.detail += ` Listed sizes (${sizes.join(', ')}) differ from your recommended ${recommendedSize}.`;
      }
    }
  }

  const score = clamp(Math.round(100 - penalties), 35, 100);
  let rating = 'Not Recommended';
  if (score >= 88) rating = 'Very Good';
  else if (score >= 76) rating = 'Good';
  else if (score >= 62) rating = 'Average';

  return {
    reliable: true,
    rating,
    tone: RATING_META[rating].tone,
    score,
    summary: RATING_META[rating].summary,
    reasons,
    disclaimer: DISCLAIMER,
    metrics: {
      frameToCheek,
      eyeRatio,
      bridgeGap,
      heightRatio,
      frameToJaw,
      frameToTemple,
      horizontalOffset,
      verticalOffset,
    },
  };
}
