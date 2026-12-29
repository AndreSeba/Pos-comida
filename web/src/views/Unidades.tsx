import { useState } from 'react'
import { api } from '../api'
import { RangoFechas, type Rango } from '../RangoFechas'
import type { Producto, UnidadesDia } from '../types'
import { Estado, useCarga } from '../ui'
import { claveDia, deClave, fechaCorta } from '../util'

type Vista = 'dia' | 'semana' | 'mes'

/** cuántas barras muestra cada vista cuando no se eligió un rango, contando el período actual */
const BARRAS: Record<Vista, number> = { dia: 14, semana: 8, mes: 6 }
const NOMBRE_VISTA: Record<Vista, string> = { dia: 'Por día', semana: 'Por semana', mes: 'Por mes' }

const masDias = (f: Date, n: number) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n)

/** inicio del período que contiene la fecha, corrido `n` períodos; la semana empieza el lunes */
function inicio(vista: Vista, f: Date, n = 0): Date {
  if (vista === 'dia') return masDias(f, n)
  if (vista === 'semana') return masDias(f, -((f.getDay() + 6) % 7) + n * 7)
  return new Date(f.getFullYear(), f.getMonth() + n, 1)
}

const sumar = (filas: UnidadesDia[]) => filas.reduce((s, f) => s + f.cantidad, 0)

/** Cuántas unidades salieron por día, semana y mes (o en un rango de fechas), de todo el menú, de una categoría o de un producto. */
export default function Unidades({ menu }: { menu: Producto[] }) {
  const [vista, setVista] = useState<Vista>('dia')
  const [conFechas, setConFechas] = useState(false)
  const [fechas, setFechas] = useState<Rango | null>(null)
  /** barra tocada (día en que empieza); null = la última, o todo el rango si se eligieron fechas */
  const [barra, setBarra] = useState<string | null>(null)
  // null = todavía no eligió: se empieza por las hamburguesas si el menú tiene esa categoría
  const [elegido, setElegido] = useState<string | null>(null)

  const rango = conFechas ? fechas : null
  const ahora = new Date()
  const hoy = masDias(ahora, 0)
  /** primer día que ya no entra */
  const fin = rango ? masDias(deClave(rango.hasta), 1) : masDias(hoy, 1)

  // una sola carga; las tres vistas salen de los mismos datos
  const r = useCarga(() => {
    const q = new URLSearchParams({
      desde: (rango ? deClave(rango.desde) : inicio('mes', hoy, 1 - BARRAS.mes)).toISOString(),
      hasta: fin.toISOString(),
      offsetMinutos: String(-ahora.getTimezoneOffset()),
    })
    return api.get<UnidadesDia[]>(`/api/reportes/unidades?${q}`)
  }, [rango])
  const datos = r.datos ?? []

  // el menú actual más lo que se vendió y ya no está, para que la opción elegida no desaparezca al cambiar las fechas
  const opciones = new Map(datos.map((f) => [f.productoId, { id: f.productoId, nombre: f.nombre, categoria: f.categoria }]))
  for (const p of menu) opciones.set(p.id, { id: p.id, nombre: p.nombre, categoria: p.categoria })
  const productos = [...opciones.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))
  const categorias = [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b))
  const inicial = categorias.find((c) => /hamburguesa/i.test(c))
  const existe = elegido === 'todo' || categorias.some((c) => `c:${c}` === elegido) || productos.some((p) => `p:${p.id}` === elegido)
  const filtro = elegido && existe ? elegido : inicial === undefined ? 'todo' : `c:${inicial}`
  const filas = datos.filter((f) => filtro === 'todo' || filtro === `c:${f.categoria}` || filtro === `p:${f.productoId}`)

  const entre = (desde: Date, hasta: Date) => {
    const [d, h] = [claveDia(desde), claveDia(hasta)]
    return filas.filter((f) => f.dia >= d && f.dia < h)
  }

  const titulo = (v: Vista, ini: Date, sig: Date): string => {
    // en un rango, la primera y la última semana o mes pueden estar cortadas: se dice qué días cuentan
    const d = rango && ini < deClave(rango.desde) ? deClave(rango.desde) : ini
    const h = masDias(rango && sig > fin ? fin : sig, -1)
    const dias = `${fechaCorta(d.getTime())} al ${fechaCorta(h.getTime())}`
    if (v === 'dia') {
      const c = claveDia(ini)
      return c === claveDia(hoy) ? 'Hoy' : c === claveDia(masDias(hoy, -1)) ? 'Ayer' : ini.toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })
    }
    if (v === 'semana') return `${!rango && claveDia(ini) === claveDia(inicio('semana', hoy)) ? 'Esta semana' : 'Semana'} (${dias})`
    const mes = ini.toLocaleDateString('es-BO', { month: 'long', year: 'numeric' })
    return d > ini || h < masDias(sig, -1) ? `${mes} (${dias})` : mes
  }

  const barras: { id: string; ini: Date; titulo: string; filas: UnidadesDia[]; total: number }[] = []
  for (let ini = rango ? inicio(vista, deClave(rango.desde)) : inicio(vista, hoy, 1 - BARRAS[vista]); ini < fin; ) {
    const sig = inicio(vista, ini, 1)
    const suyas = entre(ini, sig)
    barras.push({ id: claveDia(ini), ini, titulo: titulo(vista, ini, sig), filas: suyas, total: sumar(suyas) })
    ini = sig
  }
  const maximo = Math.max(1, ...barras.map((b) => b.total))
  const tocada = barras.find((b) => b.id === barra)
  const actual = tocada ?? (rango
    ? { id: '', titulo: rango.desde === rango.hasta ? barras[0].titulo : `Del ${fechaCorta(deClave(rango.desde).getTime())} al ${fechaCorta(deClave(rango.hasta).getTime())}`, filas, total: sumar(filas) }
    : barras[barras.length - 1])

  const detalle = [...new Set(actual.filas.map((f) => f.productoId))]
    .map((id) => {
      const suyas = actual.filas.filter((f) => f.productoId === id)
      return { id, nombre: suyas[0].nombre, cantidad: sumar(suyas) }
    })
    .sort((a, b) => b.cantidad - a.cantidad)

  // días en que el negocio vendió algo (no solo lo filtrado): los días cerrados no bajan el promedio
  const diasAbiertos = new Set(datos.map((f) => f.dia)).size
  const total = sumar(filas)
  const promedio = diasAbiertos ? total / diasAbiertos : 0
  const tarjetas: [string, string, string][] = rango
    ? [
        ['Total', String(total), 'unidades'],
        ['Promedio', promedio.toLocaleString('es-BO', { maximumFractionDigits: 1 }), 'por día'],
        ['Días con ventas', String(diasAbiertos), 'del negocio'],
      ]
    : ([['dia', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Este mes']] as const).map(([v, t]) => [t, String(sumar(entre(inicio(v, hoy), fin))), 'unidades'])

  return (
    <>
      <label className="block mb-4">
        <span className="form-label">Qué contar</span>
        <select className="form-select" value={filtro} onChange={(e) => setElegido(e.target.value)}>
          <option value="todo">Todos los productos</option>
          {categorias.map((c) => (
            <optgroup key={c} label={c || 'Sin categoría'}>
              <option value={`c:${c}`}>{c || 'Sin categoría'} (todas juntas)</option>
              {productos.filter((p) => p.categoria === c).map((p) => <option key={p.id} value={`p:${p.id}`}>{p.nombre}</option>)}
            </optgroup>
          ))}
        </select>
      </label>

      <div className="btn-group w-full mb-4" role="group" aria-label="Período">
        {[false, true].map((x) => (
          <button key={String(x)} className={'btn btn-outline-primary' + (x === conFechas ? ' active' : '')} aria-pressed={x === conFechas} onClick={() => { setConFechas(x); setBarra(null) }}>
            {x ? 'Elegir fechas' : 'Hasta hoy'}
          </button>
        ))}
      </div>
      {conFechas && <RangoFechas valor={fechas} onAplicar={(f) => { setFechas(f); setBarra(null) }} />}

      <Estado cargando={r.cargando && !r.datos} error={r.error} onReintentar={r.recargar} />
      {r.datos && (
        <div className={r.cargando ? 'opacity-50' : ''}>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {tarjetas.map(([t, valor, nota]) => (
              <div key={t} className="card shadow-sm p-4">
                <span className="text-muted-foreground text-sm font-semibold">{t}</span>
                <strong className="text-3xl">{valor}</strong>
                <small className="text-muted-foreground">{nota}</small>
              </div>
            ))}
          </div>

          <div className="btn-group w-full mb-4" role="group" aria-label="Agrupar">
            {(['dia', 'semana', 'mes'] as const).map((v) => (
              <button key={v} className={'btn btn-outline-primary' + (v === vista ? ' active' : '')} aria-pressed={v === vista} onClick={() => { setVista(v); setBarra(null) }}>{NOMBRE_VISTA[v]}</button>
            ))}
          </div>

          <section className="card shadow-sm mb-4 p-4">
            {/* un rango largo por día no entra en la pantalla: el gráfico se desliza de costado */}
            <div className="overflow-x-auto">
              <div className="barras" style={{ height: 190, minWidth: barras.length > 14 ? barras.length * 30 : undefined }}>
                {barras.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="barra border-0 bg-transparent p-0 cursor-pointer"
                    title={`${b.titulo}: ${b.total}`}
                    aria-label={`${b.titulo}: ${b.total} unidades`}
                    aria-pressed={b === tocada}
                    onClick={() => setBarra(rango && b === tocada ? null : b.id)}
                  >
                    <span className="flex w-full min-h-0 flex-1 flex-col items-center justify-end">
                      <span className="text-xs font-semibold">{b.total || ''}</span>
                      <span className="b block" style={{ height: `${(b.total / maximo) * 85}%`, opacity: b.id === actual.id || !actual.id ? 1 : 0.45 }} />
                    </span>
                    <small>{vista === 'mes' ? b.ini.toLocaleDateString('es-BO', { month: 'short' }) : vista === 'semana' || (rango && b.ini.getDate() === 1) ? fechaCorta(b.ini.getTime()) : b.ini.getDate()}</small>
                  </button>
                ))}
              </div>
            </div>
            <small className="text-muted-foreground mt-2">Tocá una barra para ver el detalle{vista === 'semana' ? '. Cada semana va de lunes a domingo' : ''}.</small>
          </section>

          <section className="card shadow-sm p-4">
            <div className="flex justify-between items-center gap-4">
              <h3 className="text-base font-bold mb-0">{actual.titulo}</h3>
              <strong className="text-lg">{actual.total}</strong>
            </div>
            {!detalle.length && <p className="text-center text-muted-foreground py-6">Sin ventas en este período</p>}
            <div className="list-group list-group-flush">
              {detalle.map((p) => (
                <div key={p.id} className="list-group-item flex justify-between items-center gap-4 px-0 bg-transparent">
                  <span>{p.nombre}</span>
                  <strong>{p.cantidad}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
