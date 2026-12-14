import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ContactForm from '../components/ContactForm';
import LeadForm from '../components/LeadForm';
import { fetchSupportConfig } from '../api/support';
import { useEyvi } from '../context/EyviContext';
import './about.css';

const FALLBACK_SUPPORT = {
  email: 'hello@eyvora.local',
  whatsapp: '',
  whatsappDisplay: '',
  hours: 'Mon-Sat, 10am-7pm IST',
  responseTime: 'We usually reply within one business day.',
  categories: [
    'Product Enquiry',
    'Order Support',
    'Payment Issue',
    'Return/Replacement',
    'Technical Support',
    'Other',
  ],
  faqs: [
    {
      question: 'How long does delivery take?',
      answer: 'Orders are dispatched within 1-2 business days. Delivery usually takes 3-7 business days across India. Multi-shop orders show a separate tracking timeline for each shipment.',
    },
    {
      question: 'Can I return or exchange a frame?',
      answer: 'Yes. Unused frames in their original condition can be returned within 14 days of delivery. Start from your Orders page or contact us with your order number.',
    },
    {
      question: 'Do you accept prescriptions?',
      answer: 'Yes. Add your prescription during checkout or upload it from your profile. Our opticians verify it before the lenses are made.',
    },
    {
      question: 'How does virtual try-on work?',
      answer: 'Virtual try-on uses your camera to track your face in real time and overlays real frames. Fit feedback is a visual estimate, not an optical measurement. Photos never leave your device.',
    },
    {
      question: 'How do I track my order?',
      answer: 'Open Orders in your account to see live status and tracking. Eyvi can also look it up for you once you are signed in.',
    },
    {
      question: 'Is payment secure?',
      answer: 'Payments are handled by Razorpay. Eyvora never sees or stores your card details. Cash on Delivery is available on eligible orders.',
    },
  ],
};

const VALUES = [
  {
    title: 'Fit before fashion',
    body: 'A frame should sit comfortably at the bridge, temples and ears. Face shape, width and proportions guide every recommendation Eyvi makes.',
  },
  {
    title: 'Real pairs, real prices',
    body: 'Recommendations come from the live catalogue — the same stock, imagery and prices you see on the product page. Nothing is invented.',
  },
  {
    title: 'Privacy by design',
    body: 'Face scanning happens on your device. Photos are never uploaded, and a face shape is only remembered if you explicitly ask us to.',
  },
  {
    title: 'Independent shops',
    body: 'Eyvora brings opticians and independent eyewear dealers together, so you can compare real frames from real shops in one place.',
  },
];

export default function About() {
  const [support, setSupport] = useState(FALLBACK_SUPPORT);
  const { setOpen, openWith } = useEyvi();
  const location = useLocation();

  useEffect(() => {
    let mounted = true;
    fetchSupportConfig()
      .then(({ data }) => {
        if (!mounted || !data) return;
        setSupport((prev) => ({
          ...prev,
          ...data,
          categories: data.categories?.length ? data.categories : prev.categories,
          faqs: data.faqs?.length ? data.faqs : prev.faqs,
        }));
      })
      .catch(() => {
        /* The page still works with the safe fallbacks above. */
      });
    return () => {
      mounted = false;
    };
  }, []);

  // React Router does not scroll to hashes on its own; Eyvi links to
  // /about#contact, so honour the hash after the page renders.
  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash]);

  const whatsappDigits = String(support.whatsapp || '').replace(/\D/g, '');
  const whatsappDisplay = support.whatsappDisplay || support.whatsapp;

  return (
    <div className="about-page">
      <section className="about-hero">
        <div className="about-hero-copy">
          <span className="eyebrow">The Eyvora story</span>
          <h1>Eyewear that starts with your face, not a filter.</h1>
          <p>
            Eyvora is an independent eyewear marketplace built around one idea: the
            right frame is the one that fits you. Browse real pairs from independent
            shops, see them on your face in real time, and let Eyvi explain why a shape
            works before you buy.
          </p>
          <div className="about-hero-actions">
            <button className="btn btn-primary btn-lg" onClick={() => openWith('Find frames for my face')}>
              Find frames with Eyvi
            </button>
            <Link className="btn btn-secondary btn-lg" to="/products">
              Browse the collection
            </Link>
          </div>
          <p className="about-hero-note">
            No photo leaves your device. Fit feedback is a visual estimate, not an
            optical measurement.
          </p>
        </div>

        <aside className="about-hero-card" aria-label="Meet Eyvi">
          <div className="about-eyvi-mark" aria-hidden="true">E</div>
          <span className="eyebrow">Meet Eyvi</span>
          <h2>Your personal AI eyewear stylist</h2>
          <p>
            Eyvi reads your face shape, recommends real frames, explains the fit and
            helps with carts, orders and tracking — all in one conversation.
          </p>
          <ul className="about-checklist">
            <li>Face-shape styling with confidence and reasons</li>
            <li>Live fit feedback across seven checks</li>
            <li>Cart, order and tracking help when signed in</li>
          </ul>
          <button className="btn btn-outline btn-block" onClick={() => setOpen(true)}>
            Chat with Eyvi
          </button>
        </aside>
      </section>

      <section className="section about-values" aria-labelledby="about-values-title">
        <div className="section-head">
          <div>
            <span className="eyebrow">What we stand for</span>
            <h2 className="section-title" id="about-values-title">A calmer way to buy eyewear</h2>
          </div>
        </div>
        <div className="about-value-grid">
          {VALUES.map((value) => (
            <article className="about-value" key={value.title}>
              <h3>{value.title}</h3>
              <p>{value.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" id="style-finder" aria-labelledby="style-finder-title">
        <div className="about-finder-intro">
          <span className="eyebrow">Personal styling</span>
          <h2 className="section-title" id="style-finder-title">Not sure where to start?</h2>
          <p className="muted">
            Answer three quick questions. A stylist will continue on WhatsApp with
            frames that match what you actually need.
          </p>
        </div>
        <LeadForm support={support} />
      </section>

      <section className="section about-faq" id="faqs" aria-labelledby="about-faq-title">
        <div className="section-head">
          <div>
            <span className="eyebrow">Good to know</span>
            <h2 className="section-title" id="about-faq-title">Frequently asked questions</h2>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => openWith('I have a question')}>
            Ask Eyvi instead
          </button>
        </div>
        <div className="faq-list">
          {support.faqs.map((faq) => (
            <details className="faq-item" key={faq.question}>
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="section about-contact" id="contact" aria-labelledby="about-contact-title">
        <div className="about-contact-info">
          <span className="eyebrow">Contact us</span>
          <h2 className="section-title" id="about-contact-title">Talk to a real person</h2>
          <p className="muted">
            Questions about a frame, an order or a payment? Send a message and the
            support team will get back to you. Signed-in customers can also ask Eyvi
            to look up an order instantly.
          </p>

          <div className="about-contact-links">
            {support.email && (
              <a className="about-contact-link" href={`mailto:${support.email}`}>
                <span className="about-contact-label">Email</span>
                <strong>{support.email}</strong>
              </a>
            )}
            {whatsappDigits && (
              <a
                className="about-contact-link"
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noreferrer"
              >
                <span className="about-contact-label">WhatsApp</span>
                <strong>{whatsappDisplay}</strong>
              </a>
            )}
            <div className="about-contact-link">
              <span className="about-contact-label">Support hours</span>
              <strong>{support.hours}</strong>
            </div>
            <div className="about-contact-link">
              <span className="about-contact-label">Response time</span>
              <strong>{support.responseTime}</strong>
            </div>
          </div>

          <div className="about-contact-actions">
            <button className="btn btn-primary" onClick={() => setOpen(true)}>
              Chat with Eyvi
            </button>
            <Link className="btn btn-outline" to="/orders">View my orders</Link>
          </div>
          <p className="form-hint">
            Prefer WhatsApp? Use the three-question style finder above and a stylist
            will continue the conversation there.
          </p>
        </div>

        <div className="about-contact-form card">
          <div className="card-body">
            <h3 style={{ marginTop: 0 }}>Send us a message</h3>
            <p className="muted" style={{ marginBottom: '1.25rem' }}>
              All fields marked by validation are required. Include your order number
              when relevant.
            </p>
            <ContactForm categories={support.categories} />
          </div>
        </div>
      </section>
    </div>
  );
}
