import { useState } from 'react';
import { getErrorMessage } from '../api/client';
import { submitContact } from '../api/support';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  category: '',
  message: '',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+()\-\s]{7,20}$/;

/**
 * Contact Us form. Client validation keeps the UI friendly; the backend
 * validates everything again and deduplicates repeated submissions.
 */
export default function ContactForm({ categories = [] }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  const options = categories.length
    ? categories
    : [
        'Product Enquiry',
        'Order Support',
        'Payment Issue',
        'Return/Replacement',
        'Technical Support',
        'Other',
      ];

  const update = (field) => (event) => {
    const { value } = event.target;
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError('');
  };

  const validate = () => {
    const next = {};
    const name = form.fullName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const message = form.message.trim();

    if (!name) next.fullName = 'Please enter your full name.';
    else if (name.length > 120) next.fullName = 'Name must be 120 characters or fewer.';

    if (!email) next.email = 'Please enter your email address.';
    else if (!EMAIL_RE.test(email)) next.email = 'Please enter a valid email address.';

    if (phone) {
      const digits = phone.replace(/\D/g, '');
      if (!PHONE_RE.test(phone) || digits.length < 7 || digits.length > 15) {
        next.phone = 'Please enter a valid phone number (7-15 digits).';
      }
    }

    if (!form.category) next.category = 'Please choose a subject.';

    if (!message) next.message = 'Please tell us how we can help.';
    else if (message.length < 10) next.message = 'Please add a little more detail (at least 10 characters).';
    else if (message.length > 2000) next.message = 'Message must be 2000 characters or fewer.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSending(true);
    try {
      const { data } = await submitContact({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        category: form.category,
        message: form.message.trim(),
      });
      setResult(data);
    } catch (err) {
      setServerError(getErrorMessage(err, 'We could not send your message. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  if (result) {
    return (
      <div className="contact-success" role="status" aria-live="polite">
        <span className="contact-success-mark" aria-hidden="true">✓</span>
        <h3>{result.duplicate ? 'We already have your message' : 'Message received'}</h3>
        <p>
          {result.duplicate
            ? 'This looks like the same message, so we kept the original ticket.'
            : 'Thanks — your message is with our support team.'}
        </p>
        <p className="contact-reference">
          Your reference: <strong>{result.reference}</strong>
        </p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setResult(null);
            setForm(EMPTY_FORM);
            setErrors({});
          }}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={onSubmit} noValidate>
      <div className="form-grid cols-2">
        <div className="field">
          <label htmlFor="contact-name">Full name</label>
          <input
            id="contact-name"
            className="input"
            value={form.fullName}
            onChange={update('fullName')}
            autoComplete="name"
            maxLength={120}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'contact-name-error' : undefined}
          />
          {errors.fullName && (
            <span className="form-error" id="contact-name-error">{errors.fullName}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="contact-email">Email</label>
          <input
            id="contact-email"
            className="input"
            type="email"
            value={form.email}
            onChange={update('email')}
            autoComplete="email"
            maxLength={254}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
          />
          {errors.email && (
            <span className="form-error" id="contact-email-error">{errors.email}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="contact-phone">Phone <span className="muted">(optional)</span></label>
          <input
            id="contact-phone"
            className="input"
            type="tel"
            value={form.phone}
            onChange={update('phone')}
            autoComplete="tel"
            maxLength={20}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
          />
          {errors.phone && (
            <span className="form-error" id="contact-phone-error">{errors.phone}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="contact-category">Subject</label>
          <select
            id="contact-category"
            value={form.category}
            onChange={update('category')}
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? 'contact-category-error' : undefined}
          >
            <option value="">Choose a subject…</option>
            {options.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          {errors.category && (
            <span className="form-error" id="contact-category-error">{errors.category}</span>
          )}
        </div>
      </div>

      <div className="field">
        <label htmlFor="contact-message">Message</label>
        <textarea
          id="contact-message"
          value={form.message}
          onChange={update('message')}
          maxLength={2000}
          rows={5}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? 'contact-message-error' : 'contact-message-hint'}
        />
        <span className="form-hint" id="contact-message-hint">
          Include your order number if your question is about a purchase. {form.message.trim().length}/2000
        </span>
        {errors.message && (
          <span className="form-error" id="contact-message-error">{errors.message}</span>
        )}
      </div>

      {serverError && <div className="alert error" role="alert">{serverError}</div>}

      <div className="contact-actions">
        <button className="btn btn-primary btn-lg" type="submit" disabled={sending}>
          {sending ? 'Sending…' : 'Send message'}
        </button>
        <span className="form-hint">
          We reply by email, usually within one business day.
        </span>
      </div>
    </form>
  );
}
