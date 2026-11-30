export const EMPTY_PRESCRIPTION = {
  label: '',
  rightSph: '',
  rightCyl: '',
  rightAxis: '',
  rightAdd: '',
  leftSph: '',
  leftCyl: '',
  leftAxis: '',
  leftAdd: '',
  pd: '',
  notes: '',
};

export const toNumberOrNull = (value) => {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
};

export const hasPrescriptionValues = (form) =>
  ['rightSph', 'rightCyl', 'rightAdd', 'leftSph', 'leftCyl', 'leftAdd'].some(
    (key) => toNumberOrNull(form?.[key]) !== null
  );

export const prescriptionPayload = (form, { makeDefault = false } = {}) => ({
  label: String(form?.label || '').trim() || 'My prescription',
  rightSph: toNumberOrNull(form?.rightSph),
  rightCyl: toNumberOrNull(form?.rightCyl),
  rightAxis: toNumberOrNull(form?.rightAxis),
  rightAdd: toNumberOrNull(form?.rightAdd),
  leftSph: toNumberOrNull(form?.leftSph),
  leftCyl: toNumberOrNull(form?.leftCyl),
  leftAxis: toNumberOrNull(form?.leftAxis),
  leftAdd: toNumberOrNull(form?.leftAdd),
  pd: toNumberOrNull(form?.pd),
  notes: String(form?.notes || '').trim() || null,
  makeDefault: Boolean(makeDefault),
});

export const formatPower = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return number.toFixed(2);
};

export const eyeSummary = (rx, side) => {
  if (!rx) return '';
  const prefix = side === 'right' ? 'right' : 'left';
  return `SPH ${formatPower(rx[`${prefix}Sph`])} · CYL ${formatPower(rx[`${prefix}Cyl`])} · AXIS ${
    rx[`${prefix}Axis`] ?? '—'
  }`;
};
