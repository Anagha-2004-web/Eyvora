import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import TryOn from './TryOn';
import { useEyvi } from '../context/EyviContext';
import {
  FACE_SHAPE_OPTIONS,
  clearFaceShape,
  faceShapeExplanation,
  loadFaceShape,
  saveFaceShape,
} from '../utils/faceShape';
import './face-scan.css';
import './studio.css';

function normaliseShape(value) {
  if (!value) return null;
  return (
    FACE_SHAPE_OPTIONS.find(
      (shape) => shape.toLowerCase() === String(value).toLowerCase(),
    ) || null
  );
}

function shapeFromLocation(location) {
  const fromState = location.state?.shape;
  if (fromState?.shape) {
    const shape = normaliseShape(fromState.shape);
    if (shape) {
      return {
        shape,
        confidence: fromState.confidence ?? null,
        explanation: fromState.explanation || faceShapeExplanation(shape),
        source: fromState.source || 'detected',
      };
    }
  }

  const saved = loadFaceShape();
  if (saved) return saved;

  const param = new URLSearchParams(location.search).get('shape');
  const shape = normaliseShape(param);
  if (shape) {
    return {
      shape,
      confidence: null,
      explanation: faceShapeExplanation(shape),
      source: 'manual',
    };
  }
  return null;
}

export default function FaceScanResults() {
  const location = useLocation();
  const navigate = useNavigate();
  const eyvi = useEyvi();

  const seeded = useMemo(() => shapeFromLocation(location), [location]);
  const [shapeResult, setShapeResult] = useState(seeded);
  const remember = Boolean(loadFaceShape()?.consent);

  // Only the shape label is ever stored, and only when the customer opted in
  // on a previous visit. The studio exposes the toggle itself.
  useEffect(() => {
    if (remember && shapeResult?.shape) {
      saveFaceShape(shapeResult);
    }
  }, [remember, shapeResult]);

  const changeShape = (value) => {
    if (!value) {
      clearFaceShape();
      setShapeResult(null);
      return;
    }
    const shape = normaliseShape(value);
    if (!shape) return;
    setShapeResult({
      shape,
      confidence: null,
      explanation: faceShapeExplanation(shape),
      source: 'manual',
    });
  };

  if (!shapeResult) {
    return (
      <div className="scan-page">
        <div className="scan-empty card">
          <div className="card-body">
            <span className="eyebrow">Face scan</span>
            <h1 style={{ margin: '.5rem 0' }}>No face shape yet</h1>
            <p className="muted" style={{ maxWidth: 560 }}>
              Run a quick camera scan and Eyvi will estimate your face shape, explain what suits
              you, and show real frames from the Eyvora catalogue. Photos never leave your device.
            </p>
            <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              <button className="btn btn-primary" onClick={() => navigate('/try-on?scan=1')}>
                Open face scan
              </button>
              <Link className="btn btn-outline" to="/products">Browse all frames</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scan-page studio-page">
      <header className="scan-hero studio-hero">
        <div>
          <span className="eyebrow">Face scan results</span>
          <h1>
            Frames for your <em>{shapeResult.shape.toLowerCase()}</em> face
          </h1>
          <p className="muted">
            Detected from your facial landmarks. Your photo stays on this device; only the shape
            label is saved, and only if you ask us to remember it.
          </p>
        </div>
        <div className="scan-hero-actions">
          <label className="studio-shape-select">
            <span className="sr-only">Change face shape</span>
            <select
              className="input"
              value={shapeResult.shape}
              onChange={(event) => changeShape(event.target.value)}
              aria-label="Change face shape"
            >
              {FACE_SHAPE_OPTIONS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <button className="btn btn-outline" onClick={() => navigate('/try-on?scan=1')}>
            Rescan face
          </button>
          <button
            className="btn btn-primary"
            onClick={() => eyvi.openWith('Find frames for my face', { faceShape: shapeResult.shape })}
          >
            Ask Eyvi
          </button>
        </div>
      </header>

      <div className="studio-shape-note">
        <span className="scan-shape-pill">{shapeResult.shape}</span>
        <div>
          <strong>{shapeResult.source === 'manual' ? 'Shape set manually' : 'Shape detected'}</strong>
          {shapeResult.source !== 'manual' && shapeResult.confidence ? (
            <span className="muted"> · {shapeResult.confidence}% confidence</span>
          ) : null}
          <p className="muted" style={{ margin: '.2rem 0 0' }}>
            {shapeResult.explanation || faceShapeExplanation(shapeResult.shape)}
          </p>
        </div>
      </div>

      <TryOn studioMode autoStart initialShape={shapeResult} />
    </div>
  );
}
