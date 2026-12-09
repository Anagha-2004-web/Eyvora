import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/format';
import { computeGlassesTransform } from '../utils/tryon';
import tryonFramePids from '../data/tryonFrames.json';
import {
  recommendSize,
  saveRecommendedSize,
  loadRecommendedSize,
  SIZE_CATEGORIES,
  sizeLabel,
  sizeMm,
} from '../utils/sizeRecommendation';

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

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

export default function TryOn() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();

  const initialProductId = params.get('productId') || '';
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState(initialProductId);
  const [product, setProduct] = useState(null);
  const [overlaySource, setOverlaySource] = useState(null);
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

  // Automatic frame-size recommendation from the detected face (cheekbone
  // width as a fraction of image width). Stored in localStorage so it can be
  // reused on the product pages.
  const [recommendedSize, setRecommendedSize] = useState(() => loadRecommendedSize()?.size || null);
  const [recommendationConfidence, setRecommendationConfidence] = useState('none');

  const recordRecommendation = (size, confidence) => {
    setRecommendedSize(size);
    setRecommendationConfidence(confidence);
    if (size) {
      saveRecommendedSize({
        size,
        confidence,
        faceWidth: null,
        imageWidth: null,
        updatedAt: new Date().toISOString(),
      });
    }
  };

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
    const { THREE, renderer, camera, canvas } = r;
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
      scene.add(plane);
      threeRef.current = { THREE, renderer, camera, scene, plane, canvas };
      setThreeSize(width, height);
      setThreeReady(true);
    } catch {
      setThreeReady(false);
    }
  };

  const loadFrameTexture = (url) => {
    const r = threeRef.current;
    if (!r || !url) return;
    try {
      new r.THREE.TextureLoader().load(
        url,
        (tex) => {
          r.plane.material.map = tex;
          r.plane.material.needsUpdate = true;
          if ('colorSpace' in tex) tex.colorSpace = r.THREE.SRGBColorSpace;
          else tex.encoding = r.THREE.sRGBEncoding;
          // Photo mode renders once per control change. The texture usually
          // arrives after that first render, so nudge a redraw; otherwise the
          // untextured material stays a solid white rectangle over the face.
          setTextureVersion((v) => v + 1);
        },
        undefined,
        () => {
          /* keep the 2D overlay if the texture cannot load */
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

    const aspect = source.height && source.width ? source.height / source.width : 0.38;

    // Same size/position maths as the 2D overlay, converted from image pixels
    // (origin top-left, y down) to Three world units (origin centre, y up).
    const specScale = Number(product?.spec?.tryOnScale || 1);
    const specOffsetY = Number(product?.spec?.tryOnOffsetY || 0);
    const drawWidth = Math.max(transform.faceWidth * 1.03 * specScale * scaleAdj, 1);
    const drawHeight = drawWidth * aspect;
    const centerY = transform.drawY ?? transform.centerY;
    const tx = transform.centerX - width / 2;
    const ty = -(centerY - height / 2);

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
        if (!initialProductId && safe.length) {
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
      ? `/frames/${pid}.png?v=3`
      : null;
    const specUrl = product?.spec?.tryOnOverlayUrl;
    const url = uploadedUrl || specUrl || builtInUrl;
    // Bundled frames are already cut to transparency; anything else needs
    // background removal before it can be overlaid.
    const preCut = !uploadedUrl && !specUrl && Boolean(builtInUrl);

    if (!url) {
      setOverlaySource(null);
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
      setOverlaySource(source);
      setOverlayCut(true);
      setOverlayNotice('');
      if (preCut && threeDEnabled && threeReady) {
        loadFrameTexture(builtInUrl);
      }
    };
    image.onerror = () => {
      if (cancelled) return;
      setOverlaySource(null);
      setOverlayCut(false);
      setOverlayNotice('The overlay image could not be loaded.');
    };
    image.src = url;
    return () => {
      cancelled = true;
    };
  }, [product]);

  // Keep the 3D frame texture in sync with the selected product, including the
  // case where 3D becomes ready after the product was chosen.
  useEffect(() => {
    if (!threeReady) return;
    const pid = Number(selectedId || product?.pid);
    if (Number.isFinite(pid) && tryonFramePids.includes(pid)) {
      loadFrameTexture(`/frames/${pid}.png?v=3`);
    }
  }, [threeReady, selectedId, product]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // A frame front is roughly as wide as the face between the cheekbones.
    const drawWidth = faceWidth * 1.03 * specScale * scaleAdj;
    const source = overlaySource;
    const aspect =
      source == null
        ? 0.38
        : (source.height && source.width ? source.height / source.width : 0.38);
    const drawHeight = drawWidth * aspect;
    const drawY = centerY + faceWidth * (specOffsetY * 0.2 + yAdj * 0.25);

    if (draw) {
      ctx.save();
      ctx.globalAlpha = opacityRef.current;
      ctx.translate(centerX, drawY);
      ctx.rotate(angle);
      if (source) {
        ctx.drawImage(source, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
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
            const result = drawOverlay(ctx, faces[0], width, height, {
              mirror: true,
              smooth: true,
              draw: !use3D,
            });
            const transform = result.transform;
            const drawn = result.drawn;
            if (transform && transform.faceWidth > 0) {
              const size = recommendSize(transform.faceWidth, width);
              recordRecommendation(size, 'high');
            }
            if (use3D && transform) {
              updateThreeFrame(transform, faceMatrix, width, height, overlaySource);
            }
            setMessage(
              drawn
                ? 'Face detected — tracking in real time.'
                : 'Face detected. Move slightly closer to measure your eyes.'
            );
          } else {
            smoothRef.current = null;
            setMessage('No face detected. Center your face and ensure good lighting.');
          }
        } catch {
          /* keep the video preview running even if a frame fails */
        }
      }
    }
    rafRef.current = requestAnimationFrame(renderVideoFrame);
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
      const vw = videoRef.current?.videoWidth || 0;
      const vh = videoRef.current?.videoHeight || 0;
      if (vw && vh) setPreviewAspect(`${vw} / ${vh}`);
      setStatus('running');
      setMessage('Camera active. Looking for your face…');
      rafRef.current = requestAnimationFrame(renderVideoFrame);
    } catch {
      setError('Could not access the camera. Allow camera permission or switch to photo upload.');
      setStatus('ready');
    }
  };

  const handlePhotoUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setCartMessage('');
    stopWebcam();
    smoothRef.current = null;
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
        const result = drawOverlay(ctx, faces[0], width, height, {
          mirror: false,
          smooth: false,
          draw: !use3D,
        });
        const transform = result.transform;
        const drawn = result.drawn;
        if (transform && transform.faceWidth > 0) {
          const size = recommendSize(transform.faceWidth, width);
          recordRecommendation(size, 'high');
        }
        if (use3D && transform) {
          updateThreeFrame(transform, faceMatrix, width, height, overlaySource);
        }
        setMessage('Face detected on your photo.');
      } else {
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
    <div>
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

      {overlayNotice && (
        <div className="alert info" style={{ marginBottom: '1rem' }}>
          {overlayNotice}
        </div>
      )}

      {recommendedSize && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <div className="card-body" style={{ display: 'flex', gap: '.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 650 }}>Recommended frame size</div>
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
            <span
              className="muted"
              style={{ fontSize: '.82rem', marginLeft: '.35rem' }}
            >
              {recommendationConfidence === 'high' ? 'Measured from your face' : 'Estimate'}
            </span>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => navigate(`/products?frameSize=${recommendedSize}`)}
            >
              Browse {sizeLabel(recommendedSize)} frames
            </button>
            <div className="form-hint" style={{ marginTop: '.35rem', flexBasis: '100%' }}>
              Approximate fit suggestion only — actual comfort may vary. You can confirm or change
              the size on the product page before adding to cart.
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="alert error" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      <div className="tryon-layout">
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

        <div style={{ display: 'grid', gap: '1rem', alignContent: 'start' }}>
          <div className="card">
            <div className="card-body">
              <h3 style={{ marginTop: 0 }}>Choose a frame</h3>
              <select className="input" key={products.length} value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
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

          <div className="card">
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

          <div className="card">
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
