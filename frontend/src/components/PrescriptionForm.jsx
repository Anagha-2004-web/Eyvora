export default function PrescriptionForm({ value, onChange, showLabel = true, idPrefix = 'rx' }) {
  const set = (field) => (event) => onChange({ ...value, [field]: event.target.value });

  const numberField = (field, label, placeholder, step = '0.25', min, max) => (
    <div className="field">
      <label htmlFor={`${idPrefix}-${field}`}>{label}</label>
      <input
        id={`${idPrefix}-${field}`}
        className="input"
        type="number"
        step={step}
        min={min}
        max={max}
        inputMode="decimal"
        placeholder={placeholder}
        value={value?.[field] ?? ''}
        onChange={set(field)}
      />
    </div>
  );

  return (
    <div style={{ display: 'grid', gap: '.75rem' }}>
      {showLabel && (
        <div className="field">
          <label htmlFor={`${idPrefix}-label`}>Name this prescription</label>
          <input
            id={`${idPrefix}-label`}
            className="input"
            placeholder="e.g. My current glasses"
            maxLength={60}
            value={value?.label ?? ''}
            onChange={set('label')}
          />
        </div>
      )}

      <div className="form-grid cols-2">
        <div className="card" style={{ padding: '.75rem', boxShadow: 'none' }}>
          <div style={{ fontWeight: 650, marginBottom: '.5rem' }}>Right eye (OD)</div>
          <div className="form-grid cols-2">
            {numberField('rightSph', 'Sphere', '-1.00', '0.25', '-20', '20')}
            {numberField('rightCyl', 'Cylinder', '-0.50', '0.25', '-10', '10')}
            {numberField('rightAxis', 'Axis', '90', '1', '0', '180')}
            {numberField('rightAdd', 'Add', '1.00', '0.25', '0', '5')}
          </div>
        </div>

        <div className="card" style={{ padding: '.75rem', boxShadow: 'none' }}>
          <div style={{ fontWeight: 650, marginBottom: '.5rem' }}>Left eye (OS)</div>
          <div className="form-grid cols-2">
            {numberField('leftSph', 'Sphere', '-1.00', '0.25', '-20', '20')}
            {numberField('leftCyl', 'Cylinder', '-0.50', '0.25', '-10', '10')}
            {numberField('leftAxis', 'Axis', '90', '1', '0', '180')}
            {numberField('leftAdd', 'Add', '1.00', '0.25', '0', '5')}
          </div>
        </div>
      </div>

      <div className="form-grid cols-2">
        {numberField('pd', 'Pupillary distance (PD), mm', '63', '0.5', '40', '90')}
        <div className="field">
          <label htmlFor={`${idPrefix}-notes`}>Notes (optional)</label>
          <input
            id={`${idPrefix}-notes`}
            className="input"
            maxLength={255}
            placeholder="e.g. progressive lenses"
            value={value?.notes ?? ''}
            onChange={set('notes')}
          />
        </div>
      </div>

      <div className="form-hint">
        Copy the values exactly as printed on your prescription. Leave a field blank if it does not apply.
        Axis is required when a cylinder value is entered.
      </div>
    </div>
  );
}
