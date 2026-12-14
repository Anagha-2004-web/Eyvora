import { useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/client';
import { submitLead } from '../api/support';

export const LEAD_THANK_YOU =
  "Thank you! We've received your preferences and will contact you on WhatsApp shortly.";

const COUNTRIES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'United States (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+33', label: 'France (+33)' },
  { code: '+81', label: 'Japan (+81)' },
  { code: '+86', label: 'China (+86)' },
];

const INTERESTS = [
  { value: 'Spectacles', note: 'Prescription and everyday frames' },
  { value: 'Sunglasses', note: 'UV protection with style' },
  { value: 'Contact Lens', note: 'Daily, monthly and toric lenses' },
];

const PURPOSES = [
  { value: 'Personal', note: 'A new look for yourself' },
  { value: 'Daily', note: 'Comfort for everyday wear' },
  { value: 'Office', note: 'Long screen days and meetings' },
  { value: 'Fashion', note: 'A statement pair' },
  { value: 'Prescription', note: 'Bring your latest prescription' },
];

const STEP_TITLES = [
  'What are you looking for?',
  "What's it for?",
  'Where should we reach you?',
  "You're all set",
];

/**
 * One-question-at-a-time lead form. Choices auto-advance; the WhatsApp step is
 * submitted to the backend and only shows a success state once the server has
 * actually stored the lead. If the API is unavailable we offer a wa.me fallback
 * and say plainly that nothing was saved automatically.
 */
export default function LeadForm({ support }) {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState({
    interest: '',
    purpose: '',
    countryCode: '+91',
    whatsappNumber: '',
  });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [fallback, setFallback] = useState(null);

  const advanceTimer = useRef(null);
  const headingRef = useRef(null);

  useEffect(() => () => clearTimeout(advanceTimer.current), []);

  useEffect(() => {
    if (step > 1) {
      // Keep keyboard and screen-reader users on the question that just appeared.
      headingRef.current?.focus({ preventScroll: false });
    }
  }, [step]);

  const scheduleAdvance = () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    clearTimeout(advanceTimer.current);
    advanceTimer.current = setTimeout(() => {
      setStep((current) => Math.min(3, current + 1));
    }, reduced ? 0 : 220);
  };

  const choose = (field, value) => {
    setAnswers((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFallback(null);
    scheduleAdvance();
  };

  const continueStep = () => {
    if (step === 1 && !answers.interest) return;
    if (step === 2 && !answers.purpose) return;
    clearTimeout(advanceTimer.current);
    setStep((current) => Math.min(3, current + 1));
  };

  const buildWhatsAppLink = () => {
    const digits = String(support?.whatsapp || '').replace(/\D/g, '');
    if (!digits) return null;
    const text = [
      'Hi Eyvora, I would like help choosing eyewear.',
      `Looking for: ${answers.interest || '—'}`,
      `Purpose: ${answers.purpose || '—'}`,
      `WhatsApp: ${answers.countryCode} ${answers.whatsappNumber || '—'}`,
    ].join('\n');
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  };

  const submitNumber = async (event) => {
    event.preventDefault();
    setFallback(null);

    const number = answers.whatsappNumber.replace(/\D/g, '');
    if (number.length < 7 || number.length > 15) {
      setErrors({ whatsappNumber: 'Enter a WhatsApp number with 7-15 digits.' });
      return;
    }
    if (!answers.countryCode) {
      setErrors({ countryCode: 'Choose a country code.' });
      return;
    }

    setErrors({});
    setSending(true);
    try {
      const { data } = await submitLead({
        interest: answers.interest,
        purpose: answers.purpose,
        countryCode: answers.countryCode,
        whatsappNumber: number,
      });
      setResult(data);
      setStep(4);
    } catch (err) {
      setFallback({
        message: err?.status
          ? getErrorMessage(
              err,
              'We could not save your details right now. Nothing was submitted automatically.'
            )
          : 'We could not reach the server, so nothing was submitted automatically.',
        whatsapp: buildWhatsAppLink(),
        email: support?.email || '',
      });
    } finally {
      setSending(false);
    }
  };

  const restart = () => {
    clearTimeout(advanceTimer.current);
    setStep(1);
    setAnswers({ interest: '', purpose: '', countryCode: '+91', whatsappNumber: '' });
    setErrors({});
    setResult(null);
    setFallback(null);
  };

  const back = () => {
    clearTimeout(advanceTimer.current);
    setErrors({});
    setFallback(null);
    setStep((current) => Math.max(1, current - 1));
  };

  const whatsappDigits = String(support?.whatsapp || '').replace(/\D/g, '');

  return (
    <div className="lead-card">
      <div className="lead-head">
        <div>
          <span className="eyebrow">Personal styling</span>
          <h2 id="lead-heading">Let Eyvi find your pair</h2>
          <p className="muted">
            Three quick questions and a stylist will continue the conversation on WhatsApp.
          </p>
        </div>
        <div className="lead-progress" aria-hidden="true">
          {[1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className={`lead-dot ${step === dot ? 'is-active' : ''} ${step > dot ? 'is-done' : ''}`}
            />
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {step < 4 ? `Step ${step} of 4` : 'Form complete'}
      </p>

      <div className="lead-body" aria-live="polite">
        <h3 className="lead-question" id="lead-question" tabIndex={-1} ref={headingRef}>
          {STEP_TITLES[step - 1]}
        </h3>

        {step === 1 && (
          <fieldset className="lead-fieldset" aria-labelledby="lead-question">
            <legend className="sr-only">Choose what you are looking for</legend>
            <div className="lead-choices">
              {INTERESTS.map((option) => (
                <label
                  key={option.value}
                  className={`lead-choice ${answers.interest === option.value ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="lead-interest"
                    value={option.value}
                    checked={answers.interest === option.value}
                    onChange={() => choose('interest', option.value)}
                  />
                  <span className="lead-choice-body">
                    <span className="lead-choice-title">{option.value}</span>
                    <span className="lead-choice-note">{option.note}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset className="lead-fieldset" aria-labelledby="lead-question">
            <legend className="sr-only">Choose what the eyewear is for</legend>
            <div className="lead-choices">
              {PURPOSES.map((option) => (
                <label
                  key={option.value}
                  className={`lead-choice ${answers.purpose === option.value ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="lead-purpose"
                    value={option.value}
                    checked={answers.purpose === option.value}
                    onChange={() => choose('purpose', option.value)}
                  />
                  <span className="lead-choice-body">
                    <span className="lead-choice-title">{option.value}</span>
                    <span className="lead-choice-note">{option.note}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === 3 && (
          <form className="lead-phone" onSubmit={submitNumber} noValidate>
            <p className="form-hint">
              We use WhatsApp only to help with this eyewear enquiry. No marketing messages.
            </p>
            <div className="lead-phone-row">
              <div className="field">
                <label htmlFor="lead-country">Country</label>
                <select
                  id="lead-country"
                  value={answers.countryCode}
                  onChange={(event) => {
                    setAnswers((prev) => ({ ...prev, countryCode: event.target.value }));
                    setErrors((prev) => ({ ...prev, countryCode: undefined }));
                    setFallback(null);
                  }}
                  aria-invalid={Boolean(errors.countryCode)}
                >
                  {COUNTRIES.map((country) => (
                    <option key={country.code} value={country.code}>{country.label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="lead-whatsapp">WhatsApp number</label>
                <input
                  id="lead-whatsapp"
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={answers.whatsappNumber}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 15);
                    setAnswers((prev) => ({ ...prev, whatsappNumber: digits }));
                    setErrors((prev) => ({ ...prev, whatsappNumber: undefined }));
                    setFallback(null);
                  }}
                  aria-invalid={Boolean(errors.whatsappNumber)}
                  aria-describedby={errors.whatsappNumber ? 'lead-whatsapp-error' : undefined}
                />
                {errors.whatsappNumber && (
                  <span className="form-error" id="lead-whatsapp-error">
                    {errors.whatsappNumber}
                  </span>
                )}
              </div>
            </div>

            {fallback && (
              <div className="alert error lead-fallback" role="alert">
                <p><strong>{fallback.message}</strong></p>
                <p>
                  Your answers are still on this page. Continue on WhatsApp and the team
                  will pick it up from there.
                </p>
                <div className="lead-fallback-actions">
                  {fallback.whatsapp ? (
                    <a
                      className="btn btn-primary"
                      href={fallback.whatsapp}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Continue on WhatsApp
                    </a>
                  ) : fallback.email ? (
                    <a className="btn btn-primary" href={`mailto:${fallback.email}`}>
                      Email support
                    </a>
                  ) : null}
                  <button type="submit" className="btn btn-secondary" disabled={sending}>
                    {sending ? 'Trying…' : 'Try again'}
                  </button>
                </div>
                {!whatsappDigits && (
                  <p className="form-hint">
                    WhatsApp is not configured on this environment, so use email support.
                  </p>
                )}
              </div>
            )}

            <div className="lead-nav">
              <button type="button" className="btn btn-secondary" onClick={back}>
                Back
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={sending}>
                {sending ? 'Saving…' : 'Submit'}
              </button>
            </div>
          </form>
        )}

        {step === 4 && result && (
          <div className="lead-success" role="status">
            <span className="lead-check" aria-hidden="true">✓</span>
            <h3>{LEAD_THANK_YOU}</h3>
            <p className="muted">
              Reference <strong>{result.reference}</strong>
              {result.duplicate ? ' · this enquiry was already on file' : ''}
            </p>
            <p className="lead-summary">
              {result.duplicate
                ? 'Your details matched an enquiry we already received, so we kept the original.'
                : `We noted ${answers.interest.toLowerCase()} for ${answers.purpose.toLowerCase()} use and will reach you at ${answers.countryCode} ${answers.whatsappNumber}.`}
            </p>
            <div className="lead-success-actions">
              {whatsappDigits && (
                <a
                  className="btn btn-secondary"
                  href={buildWhatsAppLink()}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open WhatsApp
                </a>
              )}
              <button type="button" className="btn btn-outline" onClick={restart}>
                Start again
              </button>
            </div>
          </div>
        )}
      </div>

      {step === 2 && (
        <div className="lead-nav">
          <button type="button" className="btn btn-secondary" onClick={back}>Back</button>
          <button type="button" className="btn btn-primary" onClick={continueStep} disabled={!answers.purpose}>
            Continue
          </button>
        </div>
      )}
      {step === 1 && (
        <div className="lead-nav">
          <span className="form-hint">
            {answers.interest ? 'Tap Continue or choose another option.' : 'Choose an option to continue.'}
          </span>
          <button type="button" className="btn btn-primary" onClick={continueStep} disabled={!answers.interest}>
            Continue
          </button>
        </div>
      )}
    </div>
  );
}
