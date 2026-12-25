import { useId } from 'react'

type Props<T extends string> = {
  legend: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

// A row of big buttons where exactly one is picked
export function Choices<T extends string>({ legend, value, options, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="choices">
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
