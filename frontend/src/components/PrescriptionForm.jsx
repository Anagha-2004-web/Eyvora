export default function PrescriptionForm({ value, onChange, showLabel = true, idPrefix = 'rx' }) {
  const set = (field) => (event) => onChange({ ...value, [field]: event.target.value });

  const numberField = (field, label, placeholder, step = '0.25', min, max) => (
    <div className="field" style={{ minWidth: 0 }}>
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
        style={{ minWidth: 0 }}
      />
    </div>
  );

  const eyeCard = (side, title) => {
    const prefix = side === 'right' ? 'right' : 'left';
    return (
      <div className="card" style={{ padding: '.85rem', boxShadow: 'none', minWidth: 0, display: 'grid', gap: '.55rem' }}>
        <div style={{ fontWeight: 650, marginBottom: '.1rem' }}>{title}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '.55rem .75rem' }}>
          {numberField(`${prefix}Sph`, 'Sphere (SPH)', '-1.00', '0.25', '-20', '20')}
          {numberField(`${prefix}Cyl`, 'Cylinder (CYL)', '-0.50', '0.25', '-10', '10')}
          {numberField(`${prefix}Axis`, 'Axis (AXIS)', '90', '1', '0', '180')}
          {numberField(`${prefix}Add`, 'Add (ADD)', '1.00', '0.25', '0', '5')}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'grid', gap: '.9rem' }}>
      {showLabel && (
        <div className="field" style={{ minWidth: 0 }}>
          <label htmlFor={`${idPrefix}-label`}>Name this prescription</label>
          <input
            id={`${idPrefix}-label`}
            className="input"
            placeholder="e.g. My current glasses"
            maxLength={60}
            value={value?.label ?? ''}
            onChange={set('label')}
            style={{ minWidth: 0 }}
          />
        </div>
      )}

      {/* Right and left eye cards sit side by side on wide screens and stack on narrow screens. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '.9rem' }}>
        {eyeCard('right', 'Right eye (OD)')}
        {eyeCard('left', 'Left eye (OS)')}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '.9rem' }}>
        {numberField('pd', 'Pupillary distance (PD), mm', '63', '0.5', '40', '90')}
        <div className="field" style={{ minWidth: 0 }}>
          <label htmlFor={`${idPrefix}-notes`}>Notes (optional)</label>
          <input
            id={`${idPrefix}-notes`}
            className="input"
            maxLength={255}
            placeholder="e.g. progressive lenses"
            value={value?.notes ?? ''}
            onChange={set('notes')}
            style={{ minWidth: 0 }}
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
