import { useId } from 'react'

type Props<T extends string> = {
  legend: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  disabled?: boolean
  hint?: string
}

// Pills side by side where exactly one is picked
export function Choices<T extends string>({ legend, value, options, onChange, disabled = false, hint }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="field" aria-describedby={hint ? `${name}-hint` : undefined}>
      <legend>{legend}</legend>
      <div className="choices">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio" name={name} disabled={disabled}
              checked={option.value === value} onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint && <p className="field-hint" id={`${name}-hint`}>{hint}</p>}
    </fieldset>
  )
}
