/**
 * Decorative layer behind the whole storefront: floating spectacles, flowers
 * and sparkles. Purely visual, so it is hidden from assistive technology and
 * never intercepts pointer events.
 */
import './background-decor.css';

function Glasses() {
  return (
    <svg viewBox="0 0 100 54" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="14" width="35" height="26" rx="12" />
      <rect x="59" y="14" width="35" height="26" rx="12" />
      <path d="M41 24c5-4 13-4 18 0" />
      <path d="M6 20 1 15M94 20l5-5" />
      <path d="M47 21h6" />
    </svg>
  );
}

function Flower() {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3">
      <circle cx="50" cy="24" r="14" />
      <circle cx="72" cy="40" r="14" />
      <circle cx="64" cy="66" r="14" />
      <circle cx="36" cy="66" r="14" />
      <circle cx="28" cy="40" r="14" />
      <circle cx="50" cy="48" r="9" fill="currentColor" fillOpacity=".18" />
    </svg>
  );
}

function Sparkle() {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
      <path d="M50 6c4 26 12 36 40 42-28 6-36 16-40 42-4-26-12-36-40-42 28-6 36-16 40-42Z" />
      <circle cx="78" cy="18" r="4" fill="currentColor" />
    </svg>
  );
}

function Leaf() {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M50 8C28 20 16 47 16 82c32 2 58-15 68-54-9-9-21-15-34-20Z" />
      <path d="M24 76c13-20 28-36 48-48" />
    </svg>
  );
}

function Ring() {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3">
      <circle cx="50" cy="50" r="34" />
      <circle cx="50" cy="50" r="17" strokeOpacity=".55" />
      <circle cx="50" cy="50" r="4" fill="currentColor" stroke="none" />
    </svg>
  );
}

function Star() {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round">
      <path d="M50 6c5 28 11 34 38 40-27 6-33 12-38 40-5-28-11-34-38-40 27-6 33-12 38-40Z" />
    </svg>
  );
}

const DECOR = [
  { shape: 'glasses', className: 'decor-1' },
  { shape: 'flower', className: 'decor-2' },
  { shape: 'sparkle', className: 'decor-3' },
  { shape: 'glasses', className: 'decor-4' },
  { shape: 'leaf', className: 'decor-5' },
  { shape: 'flower', className: 'decor-6' },
  { shape: 'sparkle', className: 'decor-7' },
  { shape: 'glasses', className: 'decor-8' },
  { shape: 'flower', className: 'decor-9' },
  { shape: 'sparkle', className: 'decor-10' },
  { shape: 'ring', className: 'decor-11' },
  { shape: 'leaf', className: 'decor-12' },
  { shape: 'star', className: 'decor-13' },
  { shape: 'sparkle', className: 'decor-14' },
  { shape: 'ring', className: 'decor-15' },
  { shape: 'star', className: 'decor-16' },
];

const SHAPES = { glasses: Glasses, flower: Flower, sparkle: Sparkle, leaf: Leaf, ring: Ring, star: Star };

export default function BackgroundDecor() {
  return (
    <div className="bg-decor" aria-hidden="true">
      {DECOR.map(({ shape, className }) => {
        const Shape = SHAPES[shape];
        return (
          <span className={`bg-decor-item ${className}`} key={className}>
            <Shape />
          </span>
        );
      })}
    </div>
  );
}
