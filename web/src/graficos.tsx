import { useEffect, useRef, useState } from 'react'

/* Gráficos de un solo color (el de la marca), hechos con HTML y SVG simples. */

const enPct = (n: number) => `${n}%`

/** línea chiquita sin ejes: solo muestra la forma de la serie */
export function Chispa({ valores }: { valores: number[] }) {
  if (valores.length < 3) return null
  const max = Math.max(1, ...valores)
  const puntos = valores.map((v, i) => `${(i / (valores.length - 1)) * 100},${28 - (v / max) * 26}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-20 shrink-0 text-primary" aria-hidden>
      <polyline points={puntos} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** anillo de avance, de 0 a 1 */
export function Anillo({ parte }: { parte: number }) {
  const largo = 2 * Math.PI * 15
  return (
    <svg viewBox="0 0 38 38" className="size-9 shrink-0 -rotate-90 text-primary" aria-hidden>
      <circle cx={19} cy={19} r={15} fill="none" stroke="var(--muted)" strokeWidth={5} />
      <circle cx={19} cy={19} r={15} fill="none" stroke="currentColor" strokeWidth={5} strokeDasharray={`${largo * Math.min(1, parte)} ${largo}`} />
    </svg>
  )
}

export interface Barra {
  id: string
  /** texto corto del eje */
  eje: string
  titulo: string
  total: number
  finDeSemana: boolean
  /** lo más vendido de ese período, para el cartelito */
  estrella?: { nombre: string; cantidad: number }
}

/** Barras o línea con el promedio marcado. Al pasar el cursor sale un cartelito; al tocar se elige el período. */
export function GraficoBarras({ barras, promedio, linea, elegida, onElegir }: {
  barras: Barra[]
  /** null = no se dibuja (por semana o mes hay períodos cortados y el promedio engañaría) */
  promedio: number | null
  linea: boolean
  elegida: string | null
  onElegir: (id: string) => void
}) {
  const [encima, setEncima] = useState<number | null>(null)
  const caja = useRef<HTMLDivElement>(null)
  const n = barras.length
  // si no entra todo, se arranca mostrando lo más reciente
  useEffect(() => { if (caja.current) caja.current.scrollLeft = caja.current.scrollWidth }, [n])

  // deja lugar arriba para el número de la barra más alta
  const tope = Math.max(1, promedio ?? 0, ...barras.map((b) => b.total)) * 1.15
  const alto = (v: number) => (v / tope) * 100
  const mayor = Math.max(...barras.map((b) => b.total))
  const apretado = n > 45
  const activa = encima === null ? undefined : barras[encima]

  return (
    <div ref={caja} className="overflow-x-auto">
      <div className="relative" style={{ minWidth: n > 10 ? n * (apretado ? 14 : 24) : undefined }} onMouseLeave={() => setEncima(null)}>
        <div className="relative h-52">
          {[25, 50, 75, 100].map((y) => <div key={y} className="absolute inset-x-0 border-t border-border/60" style={{ bottom: enPct(y) }} />)}
          <div className="absolute inset-0 flex border-b">
            {barras.map((b, i) => (
              <button
                key={b.id}
                type="button"
                className={'relative h-full min-w-0 flex-1 border-0 p-0 outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ' + (encima === i ? 'bg-foreground/5' : b.finDeSemana ? 'bg-primary/8' : 'bg-transparent')}
                aria-label={`${b.titulo}: ${b.total} unidades`}
                aria-pressed={b.id === elegida}
                onMouseEnter={() => setEncima(i)}
                onFocus={() => setEncima(i)}
                onBlur={() => setEncima(null)}
                onClick={() => onElegir(b.id)}
              >
                {!linea && (
                  <span
                    className="absolute bottom-0 left-1/2 w-[72%] max-w-14 -translate-x-1/2 rounded-t-[4px]"
                    style={{
                      height: enPct(alto(b.total)),
                      background: 'linear-gradient(to top, color-mix(in oklab, var(--primary) 78%, var(--card)), var(--primary))',
                      opacity: elegida && elegida !== b.id ? 0.4 : 1,
                    }}
                  />
                )}
                {b.total > 0 && (!apretado || b.total === mayor || b.id === elegida) && (
                  <span className="absolute left-1/2 z-10 -translate-x-1/2 pb-1 text-xs font-semibold" style={{ bottom: `calc(${alto(b.total)}% + ${linea ? 4 : 0}px)` }}>{b.total}</span>
                )}
              </button>
            ))}
          </div>
          {linea && (
            <>
              <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full text-primary" aria-hidden>
                <polyline points={barras.map((b, i) => `${i + 0.5},${100 - alto(b.total)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {barras.map((b, i) => (!apretado || i === encima || b.id === elegida) && (
                <span key={b.id} className="pointer-events-none absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary ring-2 ring-card" style={{ left: enPct(((i + 0.5) / n) * 100), bottom: enPct(alto(b.total)) }} />
              ))}
            </>
          )}
          {promedio !== null && promedio > 0 && (
            <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/50" style={{ bottom: enPct(alto(promedio)) }} />
          )}
          {activa && encima !== null && (
            <div
              className="pointer-events-none absolute top-0 z-20 hidden w-52 rounded-lg border bg-card p-3 text-left text-sm shadow-lg sm:block"
              style={encima < n / 2 ? { left: `calc(${((encima + 0.5) / n) * 100}% + 34px)` } : { right: `calc(${(1 - (encima + 0.5) / n) * 100}% + 34px)` }}
            >
              <span className="block text-xs text-muted-foreground first-letter:uppercase">{activa.titulo}</span>
              <strong>{activa.total} unidades</strong>
              {promedio !== null && promedio > 0 && activa.total > 0 && (
                <span className="block text-xs text-muted-foreground">{conSigno((activa.total / promedio - 1) * 100)} vs. promedio</span>
              )}
              {activa.estrella && <span className="mt-1 block text-xs text-muted-foreground">Más vendido: {activa.estrella.nombre} ({activa.estrella.cantidad})</span>}
            </div>
          )}
        </div>
        <div className="flex pt-1">
          {barras.map((b, i) => (
            <span key={b.id} className="flex min-w-0 flex-1 justify-center overflow-visible whitespace-nowrap text-[11px] text-muted-foreground">
              {!apretado || i % 7 === 0 ? b.eje : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export const conSigno = (p: number) => `${p > 0 ? '+' : ''}${p.toLocaleString('es-BO', { maximumFractionDigits: 1 })}%`

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Día de la semana por franja horaria: cuanto más fuerte el color, más unidades. */
export function MapaCalor({ franjas }: { franjas: { texto: string; dias: number[] }[] }) {
  const max = Math.max(1, ...franjas.flatMap((f) => f.dias))
  // cinco pasos del mismo color; 0 queda en gris
  const color = (paso: number) => (paso === 0 ? 'var(--muted)' : `color-mix(in oklab, var(--primary) ${paso * 18 + 10}%, var(--card))`)
  return (
    <>
      <div className="grid grid-cols-[auto_repeat(7,minmax(0,1fr))] items-center gap-1 text-xs text-muted-foreground">
        {franjas.map((f) => [
          <span key={f.texto} className="pr-1 text-right tabular-nums">{f.texto}</span>,
          ...f.dias.map((v, i) => {
            const texto = `${DIAS[i]} ${f.texto}: ${v} unidades`
            return <span key={f.texto + i} role="img" aria-label={texto} title={texto} className="h-6 rounded-[4px]" style={{ background: color(Math.ceil((v / max) * 5)) }} />
          }),
        ])}
        <span />
        {DIAS.map((d) => <span key={d} className="text-center">{d}</span>)}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-xs text-muted-foreground" aria-hidden>
        Menos {[0, 1, 2, 3, 4, 5].map((p) => <span key={p} className="size-3 rounded-[3px]" style={{ background: color(p) }} />)} Más
      </div>
    </>
  )
}
