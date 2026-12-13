import { OPCIONES_FLUJO, type FlujoCliente } from '@/lib/negocio'

// Selector de lo que ve el cliente al agradecer: reseñas y propinas, solo reseñas o solo propinas.
// Tres opciones en vez de dos interruptores: nunca quedan las dos apagadas.
export function FlujoClientePicker({ value, onChange, disabled }: { value: FlujoCliente; onChange: (v: FlujoCliente) => void; disabled?: boolean }) {
  const actual = OPCIONES_FLUJO.find(o => o.value === value)
  return (
    <div>
      <div className="tk-segmented" role="radiogroup" aria-label="Qué ve el cliente">
        {OPCIONES_FLUJO.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} disabled={disabled} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {actual && <p className="tk-muted" style={{ marginTop: 6 }}>{actual.desc}</p>}
    </div>
  )
}
