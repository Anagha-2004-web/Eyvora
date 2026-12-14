import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useEyvi } from '../context/EyviContext';
import { formatCurrency } from '../utils/format';
import { computeGlassesTransform } from '../utils/tryon';
import tryonFramePids from '../data/tryonFrames.json';
import {
  FACE_SHAPE_OPTIONS,
  classifyFaceShape,
  faceShapeExplanation,
  clearFaceShape,
  loadFaceShape,
  saveFaceShape,
} from '../utils/faceShape';
import { analyzeTryOnFit } from '../utils/tryonFeedback';
import './tryon-extras.css';
import {
  estimateFaceWidthMm,
  sizeFromFaceWidthMm,
  saveRecommendedSize,
  loadRecommendedSize,
  sizeLabel,
  sizeMm,
  ASSUMED_IPD_MM,
} from '../utils/sizeRecommendation';

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const RATING_TONE = {
  'Very Good': 'success',
  Good: 'good',
  Average: 'accent',
  'Not Recommended': 'danger',
};

/**
 * Product photos are studio shots on a background that is not always white
 * (white, light grey, cyan, beige...). Overlaying them directly would paint a
 * solid rectangle over the face, so we:
 *   1. learn the background colour(s) by sampling the image border,
 *   2. flood-fill background pixels connected to the border to transparency,
 *   3. trim the transparent margins so the frame fills the overlay box.
 * Falls back to the original image when pixel access is blocked (e.g. CORS).
 */
function buildOverlaySource(image) {
  const naturalWidth = image.naturalWidth || image.width || 1;
  const naturalHeight = image.naturalHeight || image.height || 1;
  const maxSide = 900;
  const ratio = Math.min(1, maxSide / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * ratio));
  const height = Math.max(1, Math.round(naturalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);

  let imageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    return image;
  }

  const pixels = imageData.data;
  const total = width * height;

  // --- 1. Learn background colours from the border ------------------------
  const buckets = new Map();
  const sample = (x, y) => {
    const offset = (y * width + x) * 4;
    if (pixels[offset + 3] < 24) return;
    const r = pixels[offset];
    const g = pixels[offset + 1];
    const b = pixels[offset + 2];
    // 32-level quantisation keeps gradients together.
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const entry = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    entry.n += 1;
    entry.r += r;
    entry.g += g;
    entry.b += b;
    buckets.set(key, entry);
  };
  const stepX = Math.max(1, Math.round(width / 80));
  const stepY = Math.max(1, Math.round(height / 80));
  for (let x = 0; x < width; x += stepX) {
    sample(x, 0);
    sample(x, height - 1);
  }
  for (let y = 0; y < height; y += stepY) {
    sample(0, y);
    sample(width - 1, y);
  }
  const borderTotal = [...buckets.values()].reduce((sum, entry) => sum + entry.n, 0);
  const references = [...buckets.values()]
    .filter((entry) => borderTotal > 0 && entry.n / borderTotal >= 0.04)
    .sort((a, b) => b.n - a.n)
    .slice(0, 4)
    .map((entry) => ({
      r: entry.r / entry.n,
      g: entry.g / entry.n,
      b: entry.b / entry.n,
    }));

  const CLOSE = 52; // RGB distance still treated as background

  const isBackground = (index) => {
    const offset = index * 4;
    const alpha = pixels[offset + 3];
    if (alpha < 24) return true;
    const r = pixels[offset];
    const g = pixels[offset + 1];
    const b = pixels[offset + 2];
    for (let i = 0; i < references.length; i += 1) {
      const ref = references[i];
      const dr = r - ref.r;
      const dg = g - ref.g;
      const db = b - ref.b;
      if (dr * dr + dg * dg + db * db <= CLOSE * CLOSE) return true;
    }
    // Plain white always counts, even when the border is mostly another colour.
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    return min > 238 && max - min < 12;
  };

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const push = (index) => {
    if (visited[index] || !isBackground(index)) return;
    visited[index] = 1;
    queue[tail++] = index;
  };

  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index / width) | 0;
    if (x > 0) push(index - 1);
    if (x < width - 1) push(index + 1);
    if (y > 0) push(index - width);
    if (y < height - 1) push(index + width);
  }

  let removed = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let i = 0; i < total; i += 1) {
    if (visited[i]) {
      pixels[i * 4 + 3] = 0;
      removed += 1;
    } else if (pixels[i * 4 + 3] > 8) {
      const x = i % width;
      const y = (i / width) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (!removed) return image;

  // Feather the cut edge slightly so it blends into skin tones.
  for (let i = 0; i < total; i += 1) {
    if (visited[i]) continue;
    const x = i % width;
    const y = (i / width) | 0;
    const nearEdge =
      (x > 0 && visited[i - 1]) ||
      (x < width - 1 && visited[i + 1]) ||
      (y > 0 && visited[i - width]) ||
      (y < height - 1 && visited[i + width]);
    if (nearEdge) {
      pixels[i * 4 + 3] = Math.round(pixels[i * 4 + 3] * 0.65);
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // --- 3. Trim empty margins so the frame fills the overlay box -----------
  if (maxX < minX || maxY < minY) return canvas;
  const pad = 2;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(width, maxX + pad + 1) - cropX;
  const cropH = Math.min(height, maxY + pad + 1) - cropY;
  if (cropW <= 0 || cropH <= 0) return canvas;
  if (cropW === width && cropH === height) return canvas;

  const trimmed = document.createElement('canvas');
  trimmed.width = cropW;
  trimmed.height = cropH;
  trimmed.getContext('2d').drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return trimmed;
}

/**
 * Work out where the actual frame front sits inside a cut-out.
 *
 * Product photos are not framed consistently: some include long temples that
 * stretch far to the sides, others are cropped to the front only. Scaling the
 * whole photo to the face makes long-temple frames far too narrow, and
 * centring the whole photo puts the lenses above or below the eyes.
 *
 * The visible front is the tall central band of the image. Its width, centre
 * and vertical optical centre give us a stable anchor for the eyes.
 */
function measureFrameGeometry(source) {
  const naturalWidth = source?.naturalWidth || source?.width || 0;
  const naturalHeight = source?.naturalHeight || source?.height || 0;
  if (!naturalWidth || !naturalHeight) return null;

  const ratio = Math.min(1, 900 / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * ratio));
  const height = Math.max(1, Math.round(naturalHeight * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, width, height);

  let pixels;
  try {
    pixels = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }

  const alphaAt = (x, y) => pixels[(y * width + x) * 4 + 3];
  const MIN_ALPHA = 60;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (alphaAt(x, y) <= MIN_ALPHA) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < minX || maxY < minY) return null;

  // Tall central band = the front of the glasses. Thin temple arms fall below
  // the threshold and stop pulling the overlay off-centre.
  const columnCount = new Uint32Array(width);
  for (let x = minX; x <= maxX; x += 1) {
    let count = 0;
    for (let y = minY; y <= maxY; y += 1) {
      if (alphaAt(x, y) > MIN_ALPHA) count += 1;
    }
    columnCount[x] = count;
  }
  let maxColumn = 0;
  for (let x = minX; x <= maxX; x += 1) {
    if (columnCount[x] > maxColumn) maxColumn = columnCount[x];
  }
  if (maxColumn <= 0) return null;

  const tallEnough = maxColumn * 0.45;
  let frontStart = -1;
  let frontEnd = -1;
  for (let x = minX; x <= maxX; x += 1) {
    if (columnCount[x] >= tallEnough) {
      if (frontStart === -1) frontStart = x;
      frontEnd = x;
    }
  }
  if (frontStart === -1) return null;

  // Optically the lens centre sits halfway down the frame front. Using the
  // front's top/bottom is more reliable than the widest row, because a thick
  // top rim often has far more opaque pixels than the lens openings.
  let frontTop = maxY;
  let frontBottom = minY;
  for (let x = frontStart; x <= frontEnd; x += 1) {
    for (let y = minY; y <= maxY; y += 1) {
      if (alphaAt(x, y) > MIN_ALPHA) {
        if (y < frontTop) frontTop = y;
        if (y > frontBottom) frontBottom = y;
        break;
      }
    }
    for (let y = maxY; y >= minY; y -= 1) {
      if (alphaAt(x, y) > MIN_ALPHA) {
        if (y > frontBottom) frontBottom = y;
        break;
      }
    }
  }
  if (frontBottom < frontTop) {
    frontTop = minY;
    frontBottom = maxY;
  }
  // Nudge up very slightly so a heavier browline does not push the lenses
  // below the pupils.
  const frontHeight = frontBottom - frontTop;
  const lensCenterY = (frontTop + frontBottom) / 2 - frontHeight * 0.02;

  return {
    frontWidth: Math.max(0.18, Math.min(1, (frontEnd - frontStart + 1) / width)),
    frontCenterX: Math.min(1, Math.max(0, (frontStart + frontEnd) / 2 / width)),
    lensCenterY: Math.min(1, Math.max(0, lensCenterY / height)),
  };
}

export default function TryOn({
  studioMode = false,
  autoStart = false,
  initialShape = null,
} = {}) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const eyvi = useEyvi();

  const initialProductId = params.get('productId') || '';
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState(initialProductId);
  const [product, setProduct] = useState(null);
  const [overlaySource, setOverlaySource] = useState(null);
  const overlayGeometryRef = useRef(null);
  const [overlayCut, setOverlayCut] = useState(false);
  const [overlayNotice, setOverlayNotice] = useState('');
  const [mode, setMode] = useState('webcam');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [scaleAdj, setScaleAdj] = useState(1);
  const [yAdj, setYAdj] = useState(0);
  const [opacity, setOpacity] = useState(0.95);
  // Keep the latest value in a ref: the webcam render loop and the 3D renderer
  // both run outside React renders, so they must not capture a stale opacity.
  const opacityRef = useRef(0.95);

  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);
  const [cartMessage, setCartMessage] = useState('');
  const [adding, setAdding] = useState(false);
  // Preview frame aspect ratio, synced to the camera/photo so both the video
  // canvas and the 3D overlay share exactly the same box (no letterbox drift).
  const [previewAspect, setPreviewAspect] = useState('4 / 3');

  // Automatic frame-size recommendation from the detected face. The ratio
  // between cheekbone width and pupil distance is converted to millimetres, so
  // the result does not change with camera resolution or distance. Stored in
  // localStorage so it can be reused on the product pages.
  const [recommendedSize, setRecommendedSize] = useState(() => loadRecommendedSize()?.size || null);
  const [recommendationConfidence, setRecommendationConfidence] = useState('none');
  const [faceWidthMm, setFaceWidthMm] = useState(() => loadRecommendedSize()?.faceWidthMm || null);
  const lastRecordedSizeRef = useRef({ size: null, mm: null });
  const sizeSamplesRef = useRef([]);

  // A median of the last few frames removes one-off spikes without adding
  // lag to the live preview.
  const stabiliseSize = (faceWidthPx, ipdPx) => {
    const mm = estimateFaceWidthMm(faceWidthPx, ipdPx);
    if (mm == null) return { size: null, mm: null };
    const samples = sizeSamplesRef.current;
    samples.push(mm);
    if (samples.length > 7) samples.shift();
    const ordered = [...samples].sort((a, b) => a - b);
    const median = ordered[Math.floor(ordered.length / 2)];
    return { size: sizeFromFaceWidthMm(median), mm: Math.round(median) };
  };

  const recordRecommendation = (size, confidence, mm = null) => {
    const previous = lastRecordedSizeRef.current;
    if (previous.size === size && previous.mm === mm) {
      return;
    }
    lastRecordedSizeRef.current = { size, mm };
    setRecommendedSize(size);
    setRecommendationConfidence(confidence);
    setFaceWidthMm(mm);
    if (size) {
      saveRecommendedSize({
        size,
        confidence,
        faceWidth: null,
        imageWidth: null,
        faceWidthMm: mm,
        ipd: ASSUMED_IPD_MM,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  // ------------------------------------------------------------------
  // Stage 3: face shape + live fit feedback.
  //
  // The camera loop runs outside React, so the values it needs live in refs.
  // Shapes are detected from MediaPipe landmarks only; no image is uploaded or
  // stored. The shape label is remembered only when the user opts in.
  // ------------------------------------------------------------------
  const [faceShapeResult, setFaceShapeResult] = useState(
    () => initialShape || (params.get('scan') === '1' ? null : loadFaceShape()),
  );
  const [rememberShape, setRememberShape] = useState(() => Boolean(loadFaceShape()?.consent));
  const [fitResult, setFitResult] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsNonce, setSuggestionsNonce] = useState(0);
  const [recoCategory, setRecoCategory] = useState('spectacles');
  const [comparison, setComparison] = useState([]);
  const scanRequested = params.get('scan') === '1';

  const shapeVotesRef = useRef({});
  const shapeSampleRef = useRef({ count: 0, lastAt: 0 });
  const stabilityRef = useRef({ frames: 0, lastWidth: 0, stable: false, lastFitAt: 0 });
  const fitInputsRef = useRef({});
  // Feed the last reliable verdict through short tracking drop-outs instead of
  // blanking the card every other frame (the old "blinking" fit feedback).
  const lastReliableFitRef = useRef(null);
  const unstableSinceRef = useRef(0);
  const selectedIdRef = useRef(selectedId);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  // Persist only when the user opted in. Manual choices are state changes too,
  // so this effect covers detection, manual selection and enabling the toggle.
  useEffect(() => {
    if (rememberShape && faceShapeResult) {
      saveFaceShape(faceShapeResult);
    }
  }, [faceShapeResult, rememberShape]);

  // The results page can change the shape from its header after this component
  // has mounted, so keep the studio in sync with the incoming shape.
  useEffect(() => {
    if (initialShape?.shape) {
      setFaceShapeResult(initialShape);
    }
  }, [initialShape?.shape]); // eslint-disable-line react-hooks/exhaustive-deps

  // In "face scan" mode the try-on studio is only a scanner. As soon as a
  // shape is known we hand off to the dedicated results screen, which shows
  // the shape feedback and real recommended frames without the camera UI.
  const scanRedirectedRef = useRef(false);
  useEffect(() => {
    if (!scanRequested || scanRedirectedRef.current || !faceShapeResult?.shape) {
      return;
    }
    scanRedirectedRef.current = true;
    const detected = faceShapeResult.shape;
    navigate(`/face-scan?shape=${encodeURIComponent(detected)}&autostart=1`, {
      state: { shape: faceShapeResult },
      replace: true,
    });
  }, [scanRequested, faceShapeResult, navigate]);

  useEffect(() => {
    fitInputsRef.current = {
      product,
      scaleAdj,
      yAdj,
      overlaySource,
      recommendedSize,
    };
  }, [product, scaleAdj, yAdj, overlaySource, recommendedSize]);

  // ------------------------------------------------------------------
  // Optional realistic 3D try-on (Three.js). The frame is rendered as a
  // textured plane in 3D space and oriented by real-time face landmarks +
  // head pose, so it pivots with the head instead of staying a flat screen
  // overlay. Falls back to the 2D canvas overlay if Three.js is unavailable.
  // ------------------------------------------------------------------
  const [threeDEnabled, setThreeDEnabled] = useState(false);
  const [threeReady, setThreeReady] = useState(false);
  const [textureVersion, setTextureVersion] = useState(0);
  const threeCanvasRef = useRef(null);
  const threeRef = useRef(null);

  useEffect(() => {
    // Enable 3D as soon as Three.js is available, then stop polling so the
    // user's manual 3D On/Off choice is respected.
    if (window.THREE) {
      setThreeDEnabled(true);
      return undefined;
    }
    const timer = setInterval(() => {
      if (window.THREE) {
        setThreeDEnabled(true);
        clearInterval(timer);
      }
    }, 800);
    return () => clearInterval(timer);
  }, []);

  const setThreeSize = (width, height) => {
    const r = threeRef.current;
    if (!r) return;
    const { renderer, camera, canvas } = r;
    canvas.width = width;
    canvas.height = height;
    // false = don't touch CSS size; CSS keeps the canvas responsive while the
    // drawing buffer matches the video so pixel coordinates line up exactly.
    renderer.setSize(width, height, false);
    const fov = 45;
    // Distance at which 1 world unit equals 1 screen pixel at z = 0.
    const distance = height / (2 * Math.tan((fov * Math.PI) / 180 / 2));
    camera.position.set(0, 0, distance);
    camera.aspect = width / Math.max(height, 1);
    camera.fov = fov;
    camera.near = 0.1;
    camera.far = distance * 4;
    camera.updateProjectionMatrix();
    r.distance = distance;
    r.width = width;
    r.height = height;
  };

  const initThree = (width, height) => {
    const THREE = window.THREE;
    if (!THREE) return;
    const canvas = threeCanvasRef.current;
    if (!canvas) return;
    if (threeRef.current) {
      const r = threeRef.current;
      if (r.width !== width || r.height !== height) setThreeSize(width, height);
      return;
    }
    try {
      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
      renderer.setClearColor(0x000000, 0);
      const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 10000);
      const scene = new THREE.Scene();
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: opacityRef.current, side: THREE.DoubleSide, depthTest: false }),
      );
      plane.rotation.order = 'YXZ';
      plane.renderOrder = 1;
      // Stay invisible until a texture is ready; an untextured plane would be a
      // solid white rectangle over the customer's face.
      plane.visible = false;
      scene.add(plane);
      threeRef.current = { THREE, renderer, camera, scene, plane, canvas };
      setThreeSize(width, height);
      setThreeReady(true);
    } catch {
      setThreeReady(false);
    }
  };

  const loadFrameTexture = (input) => {
    const r = threeRef.current;
    if (!r || !input) return;
    const applyTexture = (tex) => {
      const previous = r.plane.material.map;
      r.plane.material.map = tex;
      r.plane.material.needsUpdate = true;
      r.plane.visible = true;
      if ('colorSpace' in tex) tex.colorSpace = r.THREE.SRGBColorSpace;
      else tex.encoding = r.THREE.sRGBEncoding;
      if (previous && previous !== tex) previous.dispose();
      // Photo mode renders once per control change. The texture usually
      // arrives after that first render, so nudge a redraw; otherwise the
      // untextured material stays a solid white rectangle over the face.
      setTextureVersion((v) => v + 1);
    };

    // A processed canvas/image already has the background removed, so use it
    // directly instead of re-downloading the original photo with its backdrop.
    if (typeof input !== 'string') {
      try {
        const tex =
          typeof HTMLCanvasElement !== 'undefined' && input instanceof HTMLCanvasElement
            ? new r.THREE.CanvasTexture(input)
            : new r.THREE.Texture(input);
        if (!(tex instanceof r.THREE.CanvasTexture)) tex.needsUpdate = true;
        applyTexture(tex);
      } catch {
        /* keep the 2D overlay if the texture cannot be created */
      }
      return;
    }

    try {
      new r.THREE.TextureLoader().load(
        input,
        applyTexture,
        undefined,
        () => {
          /* keep the 2D overlay if the texture cannot load */
          r.plane.visible = false;
        },
      );
    } catch {
      /* texture load failure: plane stays untextured */
    }
  };

  const updateThreeFrame = (transform, matrix, width, height, source) => {
    let r = threeRef.current;
    if (!r || !transform || !source) return;
    const { plane, camera, renderer, scene } = r;
    if (r.width !== width || r.height !== height) setThreeSize(width, height);

    const aspect =
      (source.naturalHeight || source.height) && (source.naturalWidth || source.width)
        ? (source.naturalHeight || source.height) / (source.naturalWidth || source.width)
        : 0.38;

    // Same size/position maths as the 2D overlay, converted from image pixels
    // (origin top-left, y down) to Three world units (origin centre, y up).
    const specScale = Number(product?.spec?.tryOnScale || 1);
    const geometry = overlayGeometryRef.current;
    const targetFrontWidth = Math.max(transform.faceWidth * 1.03 * specScale * scaleAdj, 1);
    const drawWidth = geometry?.frontWidth
      ? targetFrontWidth / geometry.frontWidth
      : targetFrontWidth;
    const drawHeight = drawWidth * aspect;
    const centerY = transform.drawY ?? transform.centerY;

    // Shift the plane so the measured lens centre, not the photo's bounding
    // box, lands on the eye line. The offset rotates with the head tilt.
    const localX = geometry ? (0.5 - geometry.frontCenterX) * drawWidth : 0;
    const localY = geometry ? (0.5 - geometry.lensCenterY) * drawHeight : 0;
    const cos = Math.cos(transform.angle);
    const sin = Math.sin(transform.angle);
    const tx = transform.centerX - width / 2 + localX * cos - localY * sin;
    const ty = -(centerY - height / 2) - (localX * sin + localY * cos);

    plane.position.set(tx, ty, 0);
    plane.scale.set(drawWidth, drawHeight, 1);

    // Roll (head tilt) from the eye line; pitch/yaw from the MediaPipe head
    // pose matrix so the frame turns/nods with the head.
    let pitch = 0;
    let yaw = 0;
    if (matrix) {
      try {
        const m = new r.THREE.Matrix4().fromArray(matrix);
        const euler = new r.THREE.Euler().setFromMatrix(m, 'YXZ');
        pitch = euler.x * 0.5;
        yaw = -euler.y * 0.5;
      } catch {
        /* keep previous orientation */
      }
    }
    plane.rotation.set(pitch, yaw, transform.angle);

    // The opacity slider must affect the WebGL frame too, not only the 2D
    // canvas fallback.
    plane.material.transparent = true;
    plane.material.opacity = opacityRef.current;

    renderer.render(scene, camera);
  };

  const disposeThree = () => {
    const r = threeRef.current;
    if (r) {
      try { r.renderer.dispose(); } catch {}
      threeRef.current = null;
    }
    setThreeReady(false);
  };

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const photoImgRef = useRef(null);
  const landmarkerRef = useRef(null);
  const modeRef = useRef('VIDEO');
  const smoothRef = useRef(null);
  const rafRef = useRef(null);
  // The RAF loop calls the newest render function through this ref. Without
  // it, the loop kept the product/overlay from the render where the camera
  // started, so choosing another frame did nothing until the camera restarted.
  const renderVideoFrameRef = useRef(null);
  const autoStartedRef = useRef(false);
  const streamRef = useRef(null);
  const lastVideoTimeRef = useRef(-1);

  // Product list for selector: the whole catalog, so frames from every
  // category (eyeglasses, frames, sunglasses) are available for try-on.
  useEffect(() => {
    let mounted = true;
    api
      .get('/api/products?size=100')
      .then(({ data }) => {
        if (!mounted) return;
        const list = data?.content || data || [];
        // Only frames with a clean, pre-cut transparent overlay are offered in
        // the picker. The rest would paint their photo background over the face.
        const overlayPids = new Set((tryonFramePids || []).map(Number));
        const safe = (Array.isArray(list) ? list : []).filter(
          (item) => item.imageUrl
            && (overlayPids.has(Number(item.pid))
              || (item.tryOnAssetUrl && String(item.tryOnStatus || '').toLowerCase() === 'approved')),
        );
        setProducts(safe);
        if (!initialProductId && safe.length && !studioMode) {
          const withImage = safe.find((p) => p.imageUrl) || safe[0];
          setSelectedId(String(withImage.pid));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Group frames by category for the selector.
  const framesByCategory = products.reduce((groups, item) => {
    const key = item.categoryName || 'Other eyewear';
    const bucket = groups.find((entry) => entry.category === key);
    if (bucket) bucket.items.push(item);
    else groups.push({ category: key, items: [item] });
    return groups;
  }, []);

  // Full product detail (needed for try-on spec and gallery)
  useEffect(() => {
    if (!selectedId) {
      setProduct(null);
      return undefined;
    }
    let cancelled = false;
    api
      .get(`/api/products/${selectedId}`)
      .then(({ data }) => {
        if (!cancelled) setProduct(data);
      })
      .catch(() => {
        if (!cancelled) setProduct(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  // Overlays are pre-cut to real transparency in public/frames/<pid>.png, so a
  // studio background can never paint a rectangle over the face. Products whose
  // photo could not be cut cleanly fall back to a guide outline.
  useEffect(() => {
    const pid = Number(product?.pid);
    const uploadedUrl = product?.tryOnAssetUrl && !String(product.tryOnAssetUrl).startsWith('/frames/')
      ? product.tryOnAssetUrl
      : null;
    const builtInUrl = Number.isFinite(pid) && tryonFramePids.includes(pid)
      ? `/frames/${pid}.png?v=4`
      : null;
    const specUrl = product?.spec?.tryOnOverlayUrl;
    const url = uploadedUrl || specUrl || builtInUrl;
    // Bundled frames are already cut to transparency; anything else needs
    // background removal before it can be overlaid.
    const preCut = !uploadedUrl && !specUrl && Boolean(builtInUrl);

    if (!url) {
      setOverlaySource(null);
      overlayGeometryRef.current = null;
      setOverlayCut(false);
      setOverlayNotice(
        product ? 'This frame’s photo cannot be overlaid cleanly — pick another frame.' : '',
      );
      return undefined;
    }

    let cancelled = false;
    const image = new Image();
    if (!preCut) image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (cancelled) return;
      const source = preCut ? image : buildOverlaySource(image);
      const geometry = measureFrameGeometry(source);
      overlayGeometryRef.current = geometry;
      setOverlaySource(source);
      setOverlayCut(true);
      setOverlayNotice('');
      if (threeDEnabled && threeReady) {
        loadFrameTexture(source);
      }
    };
    image.onerror = () => {
      if (cancelled) return;
      setOverlaySource(null);
      overlayGeometryRef.current = null;
      setOverlayCut(false);
      setOverlayNotice('The overlay image could not be loaded.');
    };
    image.src = url;
    return () => {
      cancelled = true;
    };
  }, [product]);

  // Keep the 3D frame texture in sync with the selected product, including the
  // case where 3D becomes ready after the product was chosen. Supports both
  // bundled cut-outs and approved uploaded assets, matching the 2D overlay.
  useEffect(() => {
    if (!threeReady) return;
    const pid = Number(selectedId || product?.pid);
    const uploadedUrl = product?.tryOnAssetUrl && !String(product.tryOnAssetUrl).startsWith('/frames/')
      ? product.tryOnAssetUrl
      : null;
    const builtInUrl = Number.isFinite(pid) && tryonFramePids.includes(pid)
      ? `/frames/${pid}.png?v=4`
      : null;
    const url = uploadedUrl || product?.spec?.tryOnOverlayUrl || builtInUrl;
    // Prefer the already processed overlay (background removed) over the raw
    // asset URL, so the 3D plane never shows a studio backdrop.
    const texture = overlaySource || url;
    if (texture) {
      loadFrameTexture(texture);
    } else if (threeRef.current) {
      threeRef.current.plane.material.map = null;
      threeRef.current.plane.material.needsUpdate = true;
      threeRef.current.plane.visible = false;
    }
  }, [threeReady, selectedId, product, overlaySource]); // eslint-disable-line react-hooks/exhaustive-deps

  // Initialize the face landmarker once
  useEffect(() => {
    let cancelled = false;
    async function createLandmarker(delegate) {
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
      return FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true,
      });
    }

    async function init() {
      if (landmarkerRef.current) return;
      setStatus('loading-model');
      setMessage('Loading the face tracking model…');
      try {
        let landmarker;
        try {
          landmarker = await createLandmarker('GPU');
        } catch {
          landmarker = await createLandmarker('CPU');
        }
        if (cancelled) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
        modeRef.current = 'VIDEO';
        setStatus('ready');
        setMessage('Model ready. Start the camera or upload a front-facing photo.');
      } catch {
        if (!cancelled) {
          setStatus('error');
          setError('Could not load the face tracking model. Check your internet connection and try again.');
        }
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const stopWebcam = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  useEffect(
    () => () => {
      stopWebcam();
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
        } catch {
          /* noop */
        }
        landmarkerRef.current = null;
      }
      disposeThree();
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const ensureLandmarkerMode = (nextMode) => {
    const landmarker = landmarkerRef.current;
    if (!landmarker || modeRef.current === nextMode) return;
    try {
      landmarker.setOptions({ runningMode: nextMode });
      modeRef.current = nextMode;
    } catch {
      /* keep previous mode */
    }
  };

  // Run the fit analysis against the latest frame. Only called from the
  // tracking loop/photo detector, so it always reads current values from refs.
  //
  // Tracking is noisy: a single dropped detection or a small head movement used
  // to flip the card between "Very Good" and "Hold still", which read as a
  // blink. Once a reliable verdict exists we keep showing it through short
  // unstable gaps, and only fall back to the guidance message after ~1.6s.
  const analyzeFit = (transform, landmarks, width, height, { stable }) => {
    const inputs = fitInputsRef.current;
    if (!inputs.product) {
      lastReliableFitRef.current = null;
      unstableSinceRef.current = 0;
      setFitResult((previous) => (previous ? null : previous));
      return;
    }

    const next = analyzeTryOnFit({
      transform,
      landmarks,
      width,
      height,
      product: inputs.product,
      scaleAdj: inputs.scaleAdj,
      overlaySource: inputs.overlaySource,
      tracking: { stable },
      recommendedSize: inputs.recommendedSize,
    });

    if (next.reliable) {
      lastReliableFitRef.current = next;
      unstableSinceRef.current = 0;
      setFitResult(next);
      return;
    }

    if (lastReliableFitRef.current) {
      if (!unstableSinceRef.current) {
        unstableSinceRef.current = performance.now();
      }
      if (performance.now() - unstableSinceRef.current < 2500) {
        return;
      }
      lastReliableFitRef.current = null;
    }
    unstableSinceRef.current = 0;
    setFitResult(next);
  };

  // Stability gate + face-shape voting + throttled fit analysis. Reliable
  // feedback and shape results are only reported after several consistent
  // frames, so a single bad detection never becomes a recommendation.
  const observeFace = (landmarks, width, height, transform) => {
    const now = performance.now();
    const stability = stabilityRef.current;

    if (transform && transform.faceWidth > 0) {
      const previousWidth = stability.lastWidth;
      const change = previousWidth > 0
        ? Math.abs(transform.faceWidth - previousWidth) / transform.faceWidth
        : 1;
      if (change < 0.035) stability.frames = Math.min(stability.frames + 1, 90);
      else stability.frames = Math.max(0, stability.frames - 1);
      stability.lastWidth = transform.faceWidth;
    } else {
      stability.frames = 0;
      stability.lastWidth = 0;
    }
    stability.stable = stability.frames >= 4;

    const sample = shapeSampleRef.current;
    if (landmarks && now - sample.lastAt >= 700) {
      sample.lastAt = now;
      const result = classifyFaceShape(landmarks, width, height);
      if (result) {
        const votes = shapeVotesRef.current;
        votes[result.shape] = (votes[result.shape] || 0) + 1;
        sample.count += 1;
        if (sample.count >= 4) {
          const ranked = Object.entries(votes).sort((a, b) => b[1] - a[1]);
          const [shape, count] = ranked[0];
          const total = ranked.reduce((sum, entry) => sum + entry[1], 0);
          const majority = {
            shape,
            confidence: Math.max(62, Math.min(96, Math.round(60 + (count / total) * 38))),
            explanation: faceShapeExplanation(shape),
            source: 'detected',
            updatedAt: new Date().toISOString(),
          };
          setFaceShapeResult((previous) => {
            if (previous?.source === 'manual') return previous;
            if (previous?.shape === shape && previous?.source === 'detected') return previous;
            return majority;
          });
        }
      }
    }

    if (now - stability.lastFitAt >= 650) {
      stability.lastFitAt = now;
      analyzeFit(transform, landmarks, width, height, { stable: stability.stable });
    }
  };

  const applyManualShape = (shape) => {
    shapeVotesRef.current = {};
    shapeSampleRef.current = { count: 0, lastAt: 0 };
    if (!shape) {
      clearFaceShape();
      setFaceShapeResult(null);
      return;
    }
    const result = {
      shape,
      confidence: null,
      explanation: faceShapeExplanation(shape),
      source: 'manual',
    };
    setFaceShapeResult(result);
  };

  const toggleRememberShape = (checked) => {
    setRememberShape(checked);
    if (!checked) clearFaceShape();
  };

  const resetFaceScan = () => {
    shapeVotesRef.current = {};
    shapeSampleRef.current = { count: 0, lastAt: 0 };
    sizeSamplesRef.current = [];
    stabilityRef.current = { frames: 0, lastWidth: 0, stable: false, lastFitAt: 0 };
    lastReliableFitRef.current = null;
    unstableSinceRef.current = 0;
    setFaceShapeResult(null);
    setFitResult(null);
    clearFaceShape();
  };

  const retakeScan = () => {
    resetFaceScan();
    if (mode === 'photo') {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
      setPhotoUrl('');
      setMode('webcam');
    }
    startWebcam();
  };

  const forgetShape = () => {
    clearFaceShape();
    setRememberShape(false);
    // Keep the in-memory estimate; detection simply stops persisting it.
  };

  // Swap the frame on the live face without remounting the camera. The render
  // loop reads the latest product/overlay through a ref, so the new frame
  // appears on the very next tracked frame.
  const selectProduct = (pid) => {
    if (pid == null) return;
    if (String(pid) === String(selectedIdRef.current)) return;
    lastReliableFitRef.current = null;
    unstableSinceRef.current = 0;
    setFitResult(null);
    setSelectedId(String(pid));
  };

  const addToComparison = () => {
    if (!product || !fitResult?.reliable) return;
    setComparison((previous) => {
      const entry = {
        pid: product.pid,
        name: product.name,
        imageUrl: product.imageUrl,
        rating: fitResult.rating,
        score: fitResult.score,
      };
      const without = previous.filter((item) => item.pid !== product.pid);
      return [...without, entry].slice(-3);
    });
  };

  const tryAnotherFrame = () => {
    const next = suggestions.find((item) => String(item.pid) !== String(selectedId));
    if (next) {
      selectProduct(next.pid);
      return;
    }
    setSuggestionsNonce((value) => value + 1);
  };

  // Shape-based picks come from the live catalogue endpoint. The assistant
  // never invents a product, price or availability.
  useEffect(() => {
    const shape = faceShapeResult?.shape;
    if (!shape) {
      setSuggestions([]);
      return undefined;
    }
    let cancelled = false;
    setSuggestionsLoading(true);
    api
      .get('/api/assistant/recommendations', {
        params: {
          shape,
          category: recoCategory,
          limit: 12,
          exclude: selectedId || undefined,
        },
      })
      .then(({ data }) => {
        if (cancelled) return;
        // The picker only offers frames that actually have a clean overlay,
        // either a bundled cutout or an approved upload. Offering a frame that
        // cannot be drawn would be a false promise.
        const overlayPids = new Set((tryonFramePids || []).map(Number));
        const usable = (Array.isArray(data) ? data : []).filter(
          (item) => item.imageUrl
            && (overlayPids.has(Number(item.pid)) || item.tryOnReady),
        );
        setSuggestions(usable.slice(0, 10));
        // In the split studio the first recommended frame becomes the live
        // preview, so the customer lands on a real suggestion straight away.
        // When the category changes, swap to the first frame of that category
        // instead of leaving the previous category on the face.
        if (studioMode && usable.length) {
          const current = String(selectedIdRef.current || '');
          if (!current || !usable.some((item) => String(item.pid) === current)) {
            selectProduct(usable[0].pid);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setSuggestionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [faceShapeResult?.shape, suggestionsNonce, recoCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  const drawOverlay = (ctx, landmarks, width, height, { mirror = false, smooth = false, draw = true } = {}) => {
    const transform = computeGlassesTransform(landmarks, width, height, { mirror });
    if (!transform) return { drawn: false, transform: null };

    let { centerX, centerY, eyeSpan, faceWidth, angle } = transform;

    if (smooth && smoothRef.current && smoothRef.current.width === width) {
      const previous = smoothRef.current;
      const k = 0.4;
      centerX = previous.centerX + (centerX - previous.centerX) * k;
      centerY = previous.centerY + (centerY - previous.centerY) * k;
      eyeSpan = previous.eyeSpan + (eyeSpan - previous.eyeSpan) * k;
      faceWidth = previous.faceWidth + (faceWidth - previous.faceWidth) * k;
      // Shortest-path smoothing, so a tilt near +/-180 degrees never spins.
      let delta = angle - previous.angle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      angle = previous.angle + delta * k;
    }
    smoothRef.current = { width, centerX, centerY, eyeSpan, faceWidth, angle };

    const specScale = Number(product?.spec?.tryOnScale || 1);
    const specOffsetY = Number(product?.spec?.tryOnOffsetY || 0);
    const geometry = overlayGeometryRef.current;
    // A frame front is roughly as wide as the face between the cheekbones.
    // When the cut-out includes long temples, scale by the visible front width
    // instead of the whole photo so the lenses stay face-sized.
    const targetFrontWidth = faceWidth * 1.03 * specScale * scaleAdj;
    const drawWidth = geometry?.frontWidth
      ? targetFrontWidth / geometry.frontWidth
      : targetFrontWidth;
    const source = overlaySource;
    const aspect =
      source == null
        ? 0.38
        : (source.naturalHeight || source.height) && (source.naturalWidth || source.width)
          ? (source.naturalHeight || source.height) / (source.naturalWidth || source.width)
          : 0.38;
    const drawHeight = drawWidth * aspect;
    const drawY = centerY + faceWidth * (specOffsetY * 0.2 + yAdj * 0.25);
    // Align the measured lens centre with the eye midpoint rather than the
    // centre of the photo's bounding box.
    const anchorX = geometry ? -geometry.frontCenterX * drawWidth : -drawWidth / 2;
    const anchorY = geometry ? -geometry.lensCenterY * drawHeight : -drawHeight / 2;

    if (draw) {
      ctx.save();
      ctx.globalAlpha = opacityRef.current;
      ctx.translate(centerX, drawY);
      ctx.rotate(angle);
      if (source) {
        ctx.drawImage(source, anchorX, anchorY, drawWidth, drawHeight);
      } else {
        // Fallback guide so users still get positional feedback while an image loads.
        const lensRadius = eyeSpan * 0.38;
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = Math.max(2, eyeSpan * 0.06);
        ctx.beginPath();
        ctx.arc(-eyeSpan * 0.32, 0, lensRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeSpan * 0.32, 0, lensRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-eyeSpan * 0.32 + lensRadius, 0);
        ctx.lineTo(eyeSpan * 0.32 - lensRadius, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
    return { drawn: true, transform: { centerX, centerY, drawY, eyeSpan, faceWidth, angle } };
  };

  const renderVideoFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !canvas || !landmarker || !streamRef.current) return;

    if (video.readyState >= 2 && video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;
      const width = video.videoWidth;
      const height = video.videoHeight;
      if (width && height) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
          smoothRef.current = null;
        }
        // Make sure the WebGL overlay exists and matches the video size. The
        // canvas is mounted whenever 3D is enabled, so the ref is available.
        if (threeDEnabled && window.THREE && threeCanvasRef.current) {
          initThree(width, height);
        }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);
        // Mirrored selfie preview
        ctx.save();
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, width, height);
        ctx.restore();

        try {
          ensureLandmarkerMode('VIDEO');
          const detection = landmarker.detectForVideo(video, performance.now());
          const faces = detection?.faceLandmarks || [];
          const faceMatrix = detection?.facialTransformationMatrices?.[0];
          if (faces.length > 0) {
            // Compute the (smoothed) transform once. In 3D mode we let the
            // WebGL plane draw the frame, so skip the 2D image draw but keep
            // the video preview visible underneath.
            const use3D = threeDEnabled && threeReady;
            const threeHasFrame = Boolean(threeRef.current?.plane?.visible);
            const result = drawOverlay(ctx, faces[0], width, height, {
              mirror: true,
              smooth: true,
              draw: !use3D || !threeHasFrame,
            });
            const transform = result.transform;
            const drawn = result.drawn;
            if (transform && transform.faceWidth > 0) {
              const measured = stabiliseSize(transform.faceWidth, transform.eyeSpan);
              recordRecommendation(measured.size, 'high', measured.mm);
            }
            if (use3D && transform) {
              updateThreeFrame(transform, faceMatrix, width, height, overlaySource);
            }
            setMessage(
              drawn
                ? 'Face detected — tracking in real time.'
                : 'Face detected. Move slightly closer to measure your eyes.'
            );
            observeFace(faces[0], width, height, transform);
          } else {
            smoothRef.current = null;
            setMessage('No face detected. Center your face and ensure good lighting.');
            observeFace(null, width, height, null);
          }
        } catch {
          /* keep the video preview running even if a frame fails */
        }
      }
    }
  }
  // Always call the latest version from the animation loop.
  renderVideoFrameRef.current = renderVideoFrame;

  const startRenderLoop = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = () => {
      renderVideoFrameRef.current?.();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const startWebcam = async () => {
    setError('');
    setMode('webcam');
    if (!landmarkerRef.current) {
      setError('The face tracking model is still loading. Please wait a moment.');
      return;
    }
    stopWebcam();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      smoothRef.current = null;
      lastVideoTimeRef.current = -1;
      stabilityRef.current = { frames: 0, lastWidth: 0, stable: false, lastFitAt: 0 };
      shapeVotesRef.current = {};
      shapeSampleRef.current = { count: 0, lastAt: 0 };
      sizeSamplesRef.current = [];
      lastReliableFitRef.current = null;
      unstableSinceRef.current = 0;
      setFitResult(null);
      const vw = videoRef.current?.videoWidth || 0;
      const vh = videoRef.current?.videoHeight || 0;
      if (vw && vh) setPreviewAspect(`${vw} / ${vh}`);
      setStatus('running');
      setMessage('Camera active. Looking for your face…');
      startRenderLoop();
    } catch {
      setError('Could not access the camera. Allow camera permission or switch to photo upload.');
      setStatus('ready');
    }
  };

  // In the split results page the camera should be live immediately, so the
  // customer sees a recommended frame on their face without pressing Start.
  useEffect(() => {
    if (!studioMode || !autoStart || autoStartedRef.current) return;
    if (status !== 'ready' || !landmarkerRef.current) return;
    autoStartedRef.current = true;
    startWebcam();
  }, [studioMode, autoStart, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePhotoUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setCartMessage('');
    stopWebcam();
    smoothRef.current = null;
    stabilityRef.current = { frames: 0, lastWidth: 0, stable: false, lastFitAt: 0 };
    shapeVotesRef.current = {};
    shapeSampleRef.current = { count: 0, lastAt: 0 };
    sizeSamplesRef.current = [];
    lastReliableFitRef.current = null;
    unstableSinceRef.current = 0;
    setFitResult(null);
    setStatus('ready');
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(URL.createObjectURL(file));
    setMode('photo');
    setMessage('Photo loaded. Detecting face…');
    event.target.value = '';
  };

  const detectOnPhoto = () => {
    const image = photoImgRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;
    if (!image || !canvas || !landmarker || !image.complete) return;
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) return;
    setPreviewAspect(`${width} / ${height}`);

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);

    if (threeDEnabled && window.THREE && threeCanvasRef.current) {
      initThree(width, height);
    }

    try {
      ensureLandmarkerMode('IMAGE');
      const detection = landmarker.detect(image);
      const faces = detection?.faceLandmarks || [];
      const faceMatrix = detection?.facialTransformationMatrices?.[0];
      if (faces.length > 0) {
        const use3D = threeDEnabled && threeReady;
        const threeHasFrame = Boolean(threeRef.current?.plane?.visible);
        const result = drawOverlay(ctx, faces[0], width, height, {
          mirror: false,
          smooth: false,
          draw: !use3D || !threeHasFrame,
        });
        const transform = result.transform;
        if (transform && transform.faceWidth > 0) {
          const measured = stabiliseSize(transform.faceWidth, transform.eyeSpan);
          recordRecommendation(measured.size, 'high', measured.mm);
        }
        if (use3D && transform) {
          updateThreeFrame(transform, faceMatrix, width, height, overlaySource);
        }
        const shapeResult = classifyFaceShape(faces[0], width, height);
        if (shapeResult) {
          const detected = { ...shapeResult, source: 'detected' };
          setFaceShapeResult((previous) => (previous?.source === 'manual' ? previous : detected));
        }
        analyzeFit(transform, faces[0], width, height, { stable: true });
        setMessage('Face detected on your photo.');
      } else {
        analyzeFit(null, null, width, height, { stable: false });
        setMessage('No face detected in this photo. Try a front-facing photo with even lighting.');
      }
    } catch {
      setError('Face detection failed for this image. Please try another photo.');
    }
  };

  // Re-render photo when fit controls or overlay change
  useEffect(() => {
    if (mode !== 'photo' || !photoUrl) return undefined;
    const timer = setTimeout(detectOnPhoto, 40);
    return () => clearTimeout(timer);
  }, [mode, photoUrl, overlaySource, scaleAdj, yAdj, opacity, selectedId, threeDEnabled, threeReady, textureVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const takeSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let output = canvas;
    const gl = threeCanvasRef.current;
    if (threeDEnabled && threeReady && gl && gl.width && gl.height) {
      // Compose the video/photo layer and the transparent 3D frame layer.
      const composed = document.createElement('canvas');
      composed.width = canvas.width;
      composed.height = canvas.height;
      const ctx = composed.getContext('2d');
      ctx.drawImage(canvas, 0, 0, composed.width, composed.height);
      ctx.drawImage(gl, 0, 0, composed.width, composed.height);
      output = composed;
    }
    const link = document.createElement('a');
    link.download = `eyvora-tryon-${Date.now()}.png`;
    link.href = output.toDataURL('image/png');
    link.click();
  };

  const addToCart = async () => {
    if (!product) return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/try-on' } } });
      return;
    }
    setAdding(true);
    setCartMessage('');
    try {
      await addItem(product.pid, 1);
      setCartMessage('Added to cart.');
    } catch (err) {
      setCartMessage(getErrorMessage(err, 'Could not add to cart.'));
    } finally {
      setAdding(false);
    }
  };

  const gallery = product?.gallery?.length ? product.gallery : product?.imageUrl ? [product.imageUrl] : [];
  const priceAvailable = product ? (product.priceAvailable || Number(product.price) > 0) : false;

  return (
    <div className={studioMode ? 'studio-shell' : undefined}>
      {!studioMode && (
        <div className="page-header">
          <div>
            <span className="eyebrow">Fit studio</span>
            <h1 style={{ marginTop: '.6rem' }}>Virtual Try-On</h1>
            <p className="muted" style={{ margin: 0 }}>
              Real-time face tracking with your camera, or upload a front-facing photo.
            </p>
          </div>
          <div className="pill">{overlayCut ? 'Transparent overlay ready' : 'Overlay ready'}</div>
        </div>
      )}

      {overlayNotice && (
        <div className="alert info" style={{ marginBottom: '1rem' }}>
          {overlayNotice}
        </div>
      )}

      {scanRequested && !faceShapeResult && (
        <div className="alert info" style={{ marginBottom: '1rem' }}>
          Face scan mode: start the camera and hold still for a moment. Eyvi will estimate your face
          shape, then suggest real frames. Nothing is uploaded or saved unless you opt in.
        </div>
      )}

      {recommendedSize && (
        <div className={`card size-card${studioMode ? ' size-card-studio' : ''}`} style={{ marginBottom: '1rem' }}>
          <div className="card-body" style={{ display: 'flex', gap: '.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 650 }}>Your estimated frame size</div>
            <span
              className="pill"
              style={{
                background: 'var(--primary-soft)',
                color: 'var(--primary)',
                fontSize: '1.15rem',
                padding: '.5rem 1.1rem',
                fontWeight: 700,
              }}
            >
              {recommendedSize} — {sizeLabel(recommendedSize)}
            </span>
            <span className="muted" style={{ fontSize: '.88rem' }}>{sizeMm(recommendedSize)}</span>
            {faceWidthMm && (
              <span className="muted" style={{ fontSize: '.82rem' }}>
                ≈ {faceWidthMm} mm face width
              </span>
            )}
            <span
              className="muted"
              style={{ fontSize: '.82rem', marginLeft: '.35rem' }}
            >
              {recommendationConfidence === 'high' ? 'Measured live' : 'Estimate'}
            </span>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => navigate(`/products?frameSize=${recommendedSize}`)}
            >
              Browse {sizeLabel(recommendedSize)} frames
            </button>
            <div className="form-hint" style={{ marginTop: '.35rem', flexBasis: '100%' }}>
              Estimated from the ratio between your cheekbones and pupils, scaled with an average
              adult pupil distance of {ASSUMED_IPD_MM} mm. This is a fit guide, not an optical
              measurement — confirm the size before ordering.
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="alert error" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      <div className={`tryon-layout${studioMode ? ' studio-layout' : ''}`}>
        <div className="tryon-preview-col" style={{ display: 'grid', gap: '1rem', alignContent: 'start' }}>
        <div className="card">
          <div className="card-body">
            <div
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: previewAspect,
                background: '#0b1220',
                borderRadius: 12,
                overflow: 'hidden',
              }}
            >
              <video ref={videoRef} playsInline muted style={{ display: 'none' }} />
              {threeDEnabled && window.THREE && (
                <canvas
                  ref={threeCanvasRef}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    pointerEvents: 'none',
                    zIndex: 2,
                  }}
                />
              )}
              <canvas
                ref={canvasRef}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
              {studioMode && fitResult?.reliable && (
                <div className="studio-fit-badge" aria-live="polite">
                  <span className={`pill fit-pill tone-${fitResult.tone}`}>{fitResult.rating}</span>
                  <span className="studio-fit-score">{fitResult.score}/100</span>
                </div>
              )}
              {studioMode && status === 'running' && !fitResult?.reliable && (
                <div className="studio-fit-badge studio-fit-badge-hint" aria-live="polite">
                  <span className="pill">Measuring fit…</span>
                </div>
              )}
              {mode === 'photo' && photoUrl && (
                <img
                  ref={photoImgRef}
                  src={photoUrl}
                  alt="Uploaded portrait"
                  onLoad={detectOnPhoto}
                  style={{ display: 'none' }}
                />
              )}
              {status === 'loading-model' && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#fff',
                    background: 'rgba(0,0,0,.45)',
                    textAlign: 'center',
                    padding: '1rem',
                  }}
                >
                  <div>
                    <div
                      className="spinner"
                      style={{ borderColor: 'rgba(255,255,255,.2)', borderTopColor: '#fff' }}
                    />
                    <div>Loading face tracking model…</div>
                  </div>
                </div>
              )}
              {mode === 'webcam' && !streamRef.current && status !== 'loading-model' && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#d1d5db',
                    textAlign: 'center',
                    padding: '1rem',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '2.5rem' }}>📷</div>
                    <div>Start your camera to try frames on live.</div>
                  </div>
                </div>
              )}
              {mode === 'photo' && !photoUrl && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#d1d5db',
                    textAlign: 'center',
                    padding: '1rem',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '2.5rem' }}>🖼️</div>
                    <div>Upload a front-facing photo to try frames on.</div>
                  </div>
                </div>
              )}
            </div>

            <div
              className={`alert ${message.includes('detected') ? 'success' : 'info'}`}
              style={{ marginTop: '.75rem' }}
            >
              {message || 'Select a frame, then start the camera or upload a photo.'}
            </div>

            <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginTop: '.75rem' }}>
              <button
                className="btn btn-primary"
                onClick={startWebcam}
                disabled={status === 'loading-model' || status === 'error'}
              >
                Start camera
              </button>
              <button className="btn btn-secondary" onClick={stopWebcam} disabled={!streamRef.current}>
                Stop camera
              </button>
              <button
                className={`btn ${threeDEnabled ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setThreeDEnabled((prev) => {
                    const next = !prev && !!window.THREE;
                    if (!next) disposeThree();
                    return next;
                  });
                }}
                disabled={!window.THREE}
                title={!window.THREE ? '3D try-on library not loaded' : 'Toggle realistic 3D frame rendering'}
              >
                {threeDEnabled ? '3D: On' : '3D: Off'}
              </button>
              <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                Upload photo
                <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
              </label>
              <button className="btn btn-outline" onClick={takeSnapshot} disabled={!streamRef.current && mode !== 'photo'}>
                Save snapshot
              </button>
            </div>
          </div>
        </div>

        {!scanRequested && (
        <div className="card">
          <div className="card-body">
            <div className="fit-header">
              <h3 style={{ margin: 0 }}>Fit feedback</h3>
              {fitResult?.reliable && (
                <span className={`pill fit-pill tone-${fitResult.tone}`}>{fitResult.rating}</span>
              )}
            </div>

            {!product ? (
              <p className="muted" style={{ margin: '.5rem 0 0' }}>
                Choose a frame to see how it fits.
              </p>
            ) : fitResult?.reliable ? (
              <>
                <p className="fit-summary">
                  {fitResult.summary}{' '}
                  <span className="muted">Fit score {fitResult.score}/100.</span>
                </p>
                <ul className="fit-reasons">
                  {fitResult.reasons.map((reason) => (
                    <li key={reason.key} className={`tone-${reason.tone}`}>
                      <span className="fit-reason-label">{reason.label}</span>
                      <span>{reason.detail}</span>
                    </li>
                  ))}
                </ul>
                <div className="fit-actions">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={tryAnotherFrame}
                    disabled={suggestionsLoading || (!suggestions.length && !faceShapeResult)}
                  >
                    Try another frame
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={addToComparison}>
                    Add to comparison
                  </button>
                </div>
              </>
            ) : (
              <p className="muted" style={{ margin: '.5rem 0 0' }}>
                {fitResult?.summary
                  || 'Start the camera or upload a photo with your whole face visible to get fit feedback.'}
              </p>
            )}

            {comparison.length > 0 && (
              <div className="fit-comparison">
                <div className="fit-comparison-head">
                  <strong>Comparison</strong>
                  <button className="link-btn" onClick={() => setComparison([])}>Clear</button>
                </div>
                <div className="fit-comparison-list">
                  {comparison.map((item) => (
                    <button
                      key={item.pid}
                      className="fit-compare-item"
                      onClick={() => selectProduct(item.pid)}
                    >
                      {item.imageUrl && <img src={item.imageUrl} alt="" />}
                      <span className="fit-compare-name">{item.name}</span>
                      <span className={`fit-dot tone-${RATING_TONE[item.rating] || 'accent'}`}>
                        {item.rating}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="form-hint" style={{ marginBottom: 0 }}>
              {fitResult?.disclaimer
                || 'Fit feedback is a visual estimate from camera landmarks, not an optical measurement.'}
            </p>
          </div>
        </div>
        )}
        </div>

        <div className="tryon-side-col" style={{ display: 'grid', gap: '1rem', alignContent: 'start' }}>
          <div className="card side-shape">
            <div className="card-body">
              <h3 style={{ marginTop: 0 }}>Face shape</h3>
              {faceShapeResult ? (
                <div className="shape-result">
                  <div className="shape-result-head">
                    <span className="pill shape-pill">{faceShapeResult.shape}</span>
                    <span className="muted">
                      {faceShapeResult.source === 'manual'
                        ? 'Set manually'
                        : faceShapeResult.confidence
                          ? `${faceShapeResult.confidence}% confidence`
                          : 'Estimated'}
                    </span>
                  </div>
                  <p className="shape-explanation">
                    {faceShapeResult.explanation
                      || faceShapeExplanation(faceShapeResult.shape)}
                  </p>
                  <div className="shape-actions">
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => eyvi.openWith('Find frames for my face', {
                        faceShape: faceShapeResult.shape,
                      })}
                    >
                      Ask Eyvi
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={retakeScan}>Retake</button>
                    <button className="btn btn-outline btn-sm" onClick={forgetShape}>
                      Forget saved shape
                    </button>
                  </div>
                </div>
              ) : (
                <p className="muted" style={{ marginTop: 0 }}>
                  Scan your face to estimate a shape, or choose one manually. Photos stay on this
                  device.
                </p>
              )}

              <div className="field" style={{ marginTop: '.75rem' }}>
                <label htmlFor="face-shape-select">Set manually</label>
                <select
                  id="face-shape-select"
                  className="input"
                  value={faceShapeResult?.shape || ''}
                  onChange={(event) => applyManualShape(event.target.value)}
                >
                  <option value="">— Not set —</option>
                  {FACE_SHAPE_OPTIONS.map((shape) => (
                    <option key={shape} value={shape}>{shape}</option>
                  ))}
                </select>
              </div>

              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={rememberShape}
                  onChange={(event) => toggleRememberShape(event.target.checked)}
                />
                Remember my face shape on this device
              </label>
              <p className="form-hint" style={{ marginBottom: 0 }}>
                I never upload or store your photo or face data. Only the shape label is saved, and
                only when you tick this box.
              </p>
            </div>
          </div>

          <div className="card side-picker">
            <div className="card-body">
              <h3 style={{ marginTop: 0 }}>Choose a frame</h3>
              {!studioMode && (
                <select className="input" key={products.length} value={selectedId} onChange={(event) => selectProduct(event.target.value)}>
                  <option value="">— Select a product —</option>
                  {framesByCategory.map((group) => (
                    <optgroup key={group.category} label={`${group.category} (${group.items.length})`}>
                      {group.items.map((item) => (
                        <option key={item.pid} value={item.pid}>
                          {item.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}

              {product && (
                <div style={{ marginTop: '.75rem', display: 'grid', gap: '.5rem' }}>
                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '.35rem',
                      display: 'grid',
                      placeItems: 'center',
                      minHeight: 120,
                    }}
                  >
                    {gallery[0] ? (
                      <img src={gallery[0]} alt={product.name} style={{ maxHeight: 150, objectFit: 'contain' }} />
                    ) : (
                      <span className="muted">No image</span>
                    )}
                  </div>
                  <div style={{ fontWeight: 650 }}>{product.name}</div>
                  <div className="muted" style={{ fontSize: '.9rem' }}>
                    {product.categoryName || 'Eyewear'}
                    {product.spec?.frameShape ? ` · ${product.spec.frameShape}` : ''}
                    {product.spec?.frameColor ? ` · ${product.spec.frameColor}` : ''}
                  </div>
                  <div className="price-row">
                    {priceAvailable ? (
                      <span className="price">{formatCurrency(product.price)}</span>
                    ) : (
                      <span className="pill warn">Price not set</span>
                    )}
                  </div>
                  {cartMessage && (
                    <div className={`alert ${cartMessage.includes('Added') ? 'success' : 'error'}`}>{cartMessage}</div>
                  )}
                  <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={addToCart}
                      disabled={adding || !(product.active ?? true)}
                    >
                      {adding ? 'Adding…' : 'Add to cart'}
                    </button>
                    <Link className="btn btn-secondary btn-sm" to={`/products/${product.pid}`}>
                      View details
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {faceShapeResult?.shape && (
            <div className="card side-picks">
              <div className="card-body">
                <div className="side-picks-head">
                  <h3 style={{ marginTop: 0 }}>
                    Frames for a {faceShapeResult.shape.toLowerCase()} face
                  </h3>
                  <div className="scan-segmented" role="group" aria-label="Frame category">
                    <button
                      type="button"
                      className={recoCategory === 'spectacles' ? 'active' : ''}
                      aria-pressed={recoCategory === 'spectacles'}
                      onClick={() => setRecoCategory('spectacles')}
                    >
                      Spectacles
                    </button>
                    <button
                      type="button"
                      className={recoCategory === 'sunglasses' ? 'active' : ''}
                      aria-pressed={recoCategory === 'sunglasses'}
                      onClick={() => setRecoCategory('sunglasses')}
                    >
                      Sunglasses
                    </button>
                  </div>
                </div>
                {suggestionsLoading ? (
                  <p className="muted" style={{ margin: 0 }}>Finding real frames…</p>
                ) : suggestions.length ? (
                  <div className={`shape-picks${studioMode ? ' shape-picks-studio' : ''}`}>
                    {suggestions.map((item) => (
                      <div
                        key={item.pid}
                        className={`shape-pick${String(item.pid) === String(selectedId) ? ' is-live' : ''}`}
                      >
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} />
                        ) : (
                          <div className="shape-pick-placeholder">No image</div>
                        )}
                        <div className="shape-pick-body">
                          <strong>{item.name}</strong>
                          <span className="muted">
                            {item.priceAvailable ? formatCurrency(item.price) : 'Price not set'}
                          </span>
                          {item.frameSize && (
                            <span className="shape-pick-size">
                              Listed size: {String(item.frameSize).replace(/,/g, ' · ')}
                            </span>
                          )}
                          <span className="shape-pick-reason">{item.rationale}</span>
                        </div>
                        <div className="shape-pick-actions">
                          <button
                            type="button"
                            className={`btn btn-sm ${String(item.pid) === String(selectedId) ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => selectProduct(item.pid)}
                          >
                            {String(item.pid) === String(selectedId)
                              ? (status === 'running' ? 'On your face' : 'Selected')
                              : 'Try on'}
                          </button>
                          <Link className="btn btn-outline btn-sm" to={`/products/${item.pid}`}>
                            View
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ margin: 0 }}>
                    No matching frames are available right now. Try another style or browse the
                    full collection.
                  </p>
                )}
                <p className="form-hint" style={{ marginBottom: 0 }}>
                  Every card comes from the live Eyvora catalogue — real images, prices and
                  availability. Style ranking uses frame names and silhouette, not invented
                  measurements.
                </p>
              </div>
            </div>
          )}

          <div className="card side-adjust">
            <div className="card-body form-grid">
              <h3 style={{ margin: 0 }}>Fit adjustments</h3>
              <div className="field">
                <label htmlFor="scale">Size: {scaleAdj.toFixed(2)}×</label>
                <input
                  id="scale"
                  type="range"
                  min="0.6"
                  max="1.6"
                  step="0.01"
                  value={scaleAdj}
                  onChange={(event) => setScaleAdj(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="offset">Vertical offset: {yAdj.toFixed(2)}</label>
                <input
                  id="offset"
                  type="range"
                  min="-0.5"
                  max="0.5"
                  step="0.01"
                  value={yAdj}
                  onChange={(event) => setYAdj(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="opacity">Opacity: {Math.round(opacity * 100)}%</label>
                <input
                  id="opacity"
                  type="range"
                  min="0.3"
                  max="1"
                  step="0.01"
                  value={opacity}
                  onChange={(event) => setOpacity(Number(event.target.value))}
                />
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setScaleAdj(1);
                  setYAdj(0);
                  setOpacity(0.95);
                }}
              >
                Reset fit
              </button>
              <div className="form-hint">
                Overlay position is driven by eye landmarks and smoothed across frames to reduce jitter.
              </div>
            </div>
          </div>

          <div className="card side-tips">
            <div className="card-body">
              <h3 style={{ marginTop: 0 }}>Tips for a good fit</h3>
              <ul style={{ margin: 0, paddingLeft: '1.1rem', color: 'var(--muted)', display: 'grid', gap: '.3rem' }}>
                <li>Face the camera directly with even lighting.</li>
                <li>Keep your whole face inside the frame.</li>
                <li>Remove caps or hair covering your eyes.</li>
                <li>Uploaded photos must be front-facing, not tilted.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
