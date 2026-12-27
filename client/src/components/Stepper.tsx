type Props = {
  label: string          // "Weight"
  value: string          // text, so a half-typed "2." stays as it is
  sign?: string          // shown before the number: "+", "−" or nothing
  unit: string
  decimal?: boolean
  less: { label: string; onClick: () => void; disabled?: boolean }
  more: { label: string; onClick: () => void }
  onType: (value: string) => void
}

// A number with minus and plus. Tapping the number itself opens the number keyboard.
export function Stepper({ label, value, sign = '', unit, decimal = false, less, more, onType }: Props) {
  return (
    <div className="stepper">
      <button type="button" aria-label={less.label} disabled={less.disabled} onClick={less.onClick}>−</button>
      <label className={`${sign}${value}`.length > 4 ? 'stepper-value long' : 'stepper-value'}>
        {sign && <span className="stepper-number">{sign}</span>}
        {/* The hidden copy makes the input exactly as wide as its number, so the unit sits right beside it */}
        <span className="stepper-number stepper-input">
          <span aria-hidden="true">{value || '0'}</span>
          <input
            aria-label={`${label}, ${unit}`} inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" placeholder="0"
            value={value} onChange={(e) => onType(e.target.value)} onFocus={(e) => e.target.select()}
          />
        </span>
        <span className="stepper-unit" aria-hidden="true">{unit}</span>
      </label>
      <button type="button" aria-label={more.label} onClick={more.onClick}>+</button>
    </div>
  )
}
