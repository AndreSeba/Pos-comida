import { useState } from 'react'
import { claveDia, deClave } from './util'

/** rango de días elegido por la persona, ambos incluidos ("2026-12-28") */
export interface Rango { desde: string; hasta: string }

const MAX_DIAS = 366

/** Desde / hasta con botón Aplicar: así no se consulta con una fecha a medio escribir. */
export function RangoFechas({ valor, onAplicar, className = 'card shadow-sm mb-4 p-4' }: { valor: Rango | null; onAplicar: (r: Rango) => void; className?: string }) {
  const hoy = claveDia(new Date())
  const [desde, setDesde] = useState(valor?.desde ?? hoy)
  const [hasta, setHasta] = useState(valor?.hasta ?? hoy)

  const dias = desde && hasta ? Math.round((deClave(hasta).getTime() - deClave(desde).getTime()) / 86_400_000) + 1 : 0
  const error = !desde || !hasta
    ? 'Completá las dos fechas.'
    : hasta > hoy || desde > hoy
      ? 'Las fechas no pueden ser futuras.'
      : dias < 1
        ? '«Desde» tiene que ser anterior o igual a «Hasta».'
        : dias > MAX_DIAS
          ? 'Elegí como máximo un año.'
          : ''

  return (
    <form
      className={className}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!error) onAplicar({ desde, hasta })
      }}
    >
      <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] items-end gap-3">
        <label className="block min-w-0">
          <span className="form-label">Desde</span>
          <input type="date" className="form-control" value={desde} max={hoy} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label className="block min-w-0">
          <span className="form-label">Hasta</span>
          <input type="date" className="form-control" value={hasta} max={hoy} onChange={(e) => setHasta(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary col-span-2 sm:col-span-1" disabled={!!error}>Aplicar</button>
      </div>
      {error && <small className="text-destructive mt-2" role="alert">{error}</small>}
    </form>
  )
}
