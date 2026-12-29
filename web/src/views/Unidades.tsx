import { ArrowDown, ArrowUp, ChartColumn, ChartLine, Download, Lightbulb, Star } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api'
import { Anillo, Chispa, conSigno, GraficoBarras, MapaCalor, type Barra } from '../graficos'
import { RangoFechas, type Rango } from '../RangoFechas'
import type { Producto, UnidadesDia } from '../types'
import { Estado, useCarga } from '../ui'
import { claveDia, deClave, fechaCorta } from '../util'

type Vista = 'dia' | 'semana' | 'mes'
type Periodo = 'hoy' | 'semana' | 'mes' | '7' | '30' | '6m' | 'fechas'

const VISTAS: [Vista, string][] = [['dia', 'Por día'], ['semana', 'Por semana'], ['mes', 'Por mes']]
const PERIODOS: [Periodo, string][] = [
  ['hoy', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Este mes'], ['7', 'Últimos 7 días'], ['30', 'Últimos 30 días'], ['6m', 'Últimos 6 meses'], ['fechas', 'Elegir fechas'],
]
const NOMBRE_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const TOP = 5

const masDias = (f: Date, n: number) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + n)
/** 0 = lunes … 6 = domingo */
const diaSemana = (f: Date) => (f.getDay() + 6) % 7
const diasEntre = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000)

/** inicio del período que contiene la fecha, corrido `n` períodos; la semana empieza el lunes */
function inicio(vista: Vista, f: Date, n = 0): Date {
  if (vista === 'dia') return masDias(f, n)
  if (vista === 'semana') return masDias(f, -diaSemana(f) + n * 7)
  return new Date(f.getFullYear(), f.getMonth() + n, 1)
}

function rangoDe(p: Exclude<Periodo, 'fechas'>, hoy: Date): Rango {
  const desde = p === 'hoy' ? hoy : p === 'semana' ? inicio('semana', hoy) : p === 'mes' ? inicio('mes', hoy) : p === '6m' ? inicio('mes', hoy, -5) : masDias(hoy, 1 - Number(p))
  return { desde: claveDia(desde), hasta: claveDia(hoy) }
}

const sumar = (filas: UnidadesDia[]) => filas.reduce((s, f) => s + f.cantidad, 0)
const diasConVentas = (filas: UnidadesDia[]) => new Set(filas.map((f) => f.dia)).size
const decimal = (n: number) => n.toLocaleString('es-BO', { maximumFractionDigits: 1 })
const parte = (n: number, total: number) => `${Math.round(total ? (n / total) * 100 : 0)}%`

/** unidades por producto, de mayor a menor */
function porProducto(filas: UnidadesDia[]) {
  const m = new Map<number, { id: number; nombre: string; cantidad: number }>()
  for (const f of filas) {
    const x = m.get(f.productoId)
    if (x) x.cantidad += f.cantidad
    else m.set(f.productoId, { id: f.productoId, nombre: f.nombre, cantidad: f.cantidad })
  }
  return [...m.values()].sort((a, b) => b.cantidad - a.cantidad)
}

/** agrupa las horas en franjas para que el mapa tenga pocas filas */
function porFranja(filas: UnidadesDia[]) {
  if (!filas.length) return []
  const horas = filas.map((f) => f.hora)
  const [min, max] = [Math.min(...horas), Math.max(...horas)]
  const distintas = new Set(horas).size
  const paso = distintas <= 8 ? 1 : distintas <= 16 ? 2 : 3
  const franjas: { texto: string; frase: string; dias: number[] }[] = []
  for (let h = min - (min % paso); h <= max; h += paso) {
    const dias = [0, 0, 0, 0, 0, 0, 0]
    for (const f of filas) if (f.hora >= h && f.hora < h + paso) dias[diaSemana(deClave(f.dia))] += f.cantidad
    // las franjas sin ninguna venta (local cerrado) no se muestran
    if (dias.some((v) => v > 0)) franjas.push({ texto: paso === 1 ? `${h} h` : `${h}–${h + paso} h`, frase: `${h}:00 a ${h + paso}:00`, dias })
  }
  return franjas
}

function descargarCsv(filas: UnidadesDia[], r: Rango) {
  // un nombre que empieza con = + - @ Excel lo tomaría como fórmula
  const celda = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  const lineas = [['Fecha', 'Hora', 'Categoría', 'Producto', 'Unidades'], ...filas.map((f) => [f.dia, `${f.hora}:00`, f.categoria, f.nombre, f.cantidad])]
  // el BOM y el punto y coma son para que Excel en español lo abra en columnas y con acentos
  const url = URL.createObjectURL(new Blob(['\ufeff' + lineas.map((l) => l.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `unidades-${r.desde}-a-${r.hasta}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Cambio({ ahora, antes, texto }: { ahora: number; antes: number; texto: string }) {
  if (!antes) return <small className="text-muted-foreground">Sin ventas para comparar ({texto})</small>
  const p = (ahora / antes - 1) * 100
  const Flecha = p < 0 ? ArrowDown : ArrowUp
  return (
    <small className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
      <span className={'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold ' + (Math.abs(p) < 0.05 ? 'bg-muted' : p > 0 ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive')}>
        {Math.abs(p) >= 0.05 && <Flecha className="size-3" aria-hidden />}{conSigno(p)}
      </span>
      vs. {texto}
    </small>
  )
}

const TITULO = 'text-sm font-semibold text-muted-foreground'

/** Cuántas unidades salieron en un período, de todo el menú, de una categoría o de un producto. */
export default function Unidades({ menu }: { menu: Producto[] }) {
  const [vista, setVista] = useState<Vista>('dia')
  const [periodo, setPeriodo] = useState<Periodo>('30')
  const [fechas, setFechas] = useState<Rango | null>(null)
  const [comparar, setComparar] = useState(true)
  const [linea, setLinea] = useState(false)
  const [verTodos, setVerTodos] = useState(false)
  /** barra tocada (día en que empieza); null = todo el rango */
  const [barra, setBarra] = useState<string | null>(null)
  // null = todavía no eligió: se empieza por las hamburguesas si el menú tiene esa categoría
  const [elegido, setElegido] = useState<string | null>(null)

  const ahora = new Date()
  const hoy = masDias(ahora, 0)
  const rango = periodo === 'fechas' ? fechas! : rangoDe(periodo, hoy)
  const desde = deClave(rango.desde)
  /** primer día que ya no entra */
  const fin = masDias(deClave(rango.hasta), 1)
  const dias = diasEntre(desde, fin)
  /** el período anterior tiene la misma cantidad de días y termina justo antes */
  const antes = masDias(desde, -dias)

  const pedir = (a: Date, b: Date) => api.get<UnidadesDia[]>(`/api/reportes/unidades?${new URLSearchParams({ desde: a.toISOString(), hasta: b.toISOString(), offsetMinutos: String(-ahora.getTimezoneOffset()) })}`)
  const r = useCarga(() => pedir(comparar ? antes : desde, fin), [rango.desde, rango.hasta, comparar])
  // los totales de hoy, la semana y el mes están siempre a la vista en los botones
  const inicioFijo = new Date(Math.min(inicio('semana', hoy).getTime(), inicio('mes', hoy).getTime()))
  const fijos = useCarga(() => pedir(inicioFijo, masDias(hoy, 1)))
  const datos = r.datos ?? []

  // el menú actual más lo que se vendió y ya no está, para que la opción elegida no desaparezca al cambiar las fechas
  const opciones = new Map([...datos, ...(fijos.datos ?? [])].map((f) => [f.productoId, { id: f.productoId, nombre: f.nombre, categoria: f.categoria }]))
  for (const p of menu) opciones.set(p.id, { id: p.id, nombre: p.nombre, categoria: p.categoria })
  const productos = [...opciones.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))
  const categorias = [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b))
  const inicial = categorias.find((c) => /hamburguesa/i.test(c))
  const existe = elegido === 'todo' || categorias.some((c) => `c:${c}` === elegido) || productos.some((p) => `p:${p.id}` === elegido)
  const filtro = elegido && existe ? elegido : inicial === undefined ? 'todo' : `c:${inicial}`
  const pasa = (f: UnidadesDia) => filtro === 'todo' || filtro === `c:${f.categoria}` || filtro === `p:${f.productoId}`
  const entre = (filas: UnidadesDia[], a: Date, b: Date) => {
    const [d, h] = [claveDia(a), claveDia(b)]
    return filas.filter((f) => f.dia >= d && f.dia < h)
  }

  const delRango = entre(datos, desde, fin)
  const filas = delRango.filter(pasa)
  const previas = entre(datos, antes, desde)
  const total = sumar(filas)
  const totalPrevio = sumar(previas.filter(pasa))
  // días en que el negocio vendió algo (no solo lo filtrado): los días cerrados no bajan el promedio
  const abiertos = diasConVentas(delRango)
  const abiertosPrevios = diasConVentas(previas)
  const promedio = abiertos ? total / abiertos : 0
  const promedioPrevio = abiertosPrevios ? totalPrevio / abiertosPrevios : 0
  const textoPrevio = dias === 1 ? (periodo === 'hoy' ? 'ayer (día completo)' : 'el día anterior') : `${fechaCorta(antes.getTime())} al ${fechaCorta(masDias(desde, -1).getTime())}`

  const titulo = (ini: Date, sig: Date): string => {
    if (vista === 'dia') {
      const c = claveDia(ini)
      return c === claveDia(hoy) ? 'Hoy' : c === claveDia(masDias(hoy, -1)) ? 'Ayer' : ini.toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })
    }
    // la primera y la última semana o mes pueden estar cortadas: se dice qué días cuentan
    const d = ini < desde ? desde : ini
    const h = masDias(sig > fin ? fin : sig, -1)
    const texto = `${fechaCorta(d.getTime())} al ${fechaCorta(h.getTime())}`
    if (vista === 'semana') return `Semana (${texto})`
    const mes = ini.toLocaleDateString('es-BO', { month: 'long', year: 'numeric' })
    return d > ini || h < masDias(sig, -1) ? `${mes} (${texto})` : mes
  }

  const barras: (Barra & { filas: UnidadesDia[] })[] = []
  for (let ini = inicio(vista, desde); ini < fin; ) {
    const sig = inicio(vista, ini, 1)
    const suyas = entre(filas, ini, sig)
    barras.push({
      id: claveDia(ini),
      eje: vista === 'mes' ? ini.toLocaleDateString('es-BO', { month: 'short' }) : vista === 'semana' || ini.getDate() === 1 || dias > 45 || (!barras.length && sig.getDate() !== 1) ? fechaCorta(ini.getTime()) : String(ini.getDate()),
      titulo: titulo(ini, sig),
      total: sumar(suyas),
      finDeSemana: vista === 'dia' && diaSemana(ini) >= 5,
      estrella: porProducto(suyas)[0],
      filas: suyas,
    })
    ini = sig
  }
  const tocada = barras.find((b) => b.id === barra)
  const mejor = barras.reduce((a, b) => (b.total > a.total ? b : a))

  const lista = porProducto(tocada ? tocada.filas : filas)
  const totalLista = tocada ? tocada.total : total
  const estrella = porProducto(filas)[0]
  const unProducto = filtro.startsWith('p:')
  const categoriaUno = unProducto ? productos.find((p) => `p:${p.id}` === filtro)?.categoria ?? '' : ''

  const franjas = porFranja(filas)
  const horasTocada = tocada ? porFranja(tocada.filas).map((f) => ({ texto: f.texto, total: f.dias.reduce((a, b) => a + b, 0) })) : []
  const maxHora = Math.max(1, ...horasTocada.map((h) => h.total))
  // se ordena por promedio de los días abiertos: en 30 días puede haber cinco lunes y cuatro jueves, y alguno cerrado
  const veces = [...new Set(delRango.map((f) => f.dia))].map((d) => diaSemana(deClave(d)))
  const porDia = NOMBRE_DIA
    .map((nombre, i) => ({ nombre, promedio: franjas.reduce((s, f) => s + f.dias[i], 0) / Math.max(1, veces.filter((d) => d === i).length) }))
    .sort((a, b) => b.promedio - a.promedio)
  const franjaTop = franjas.map((f) => ({ frase: f.frase, total: f.dias.reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total)[0]
  // con pocos días o pocas ventas una conclusión sería casualidad
  const hayConclusion = dias >= 14 && total >= 20

  const cuentaFija: Partial<Record<Periodo, number>> = {}
  if (fijos.datos) for (const v of ['hoy', 'semana', 'mes'] as const) cuentaFija[v] = sumar(entre(fijos.datos.filter(pasa), inicio(v === 'hoy' ? 'dia' : v, hoy), masDias(hoy, 1)))

  const elegirPeriodo = (p: Periodo) => {
    if (p === 'fechas') setFechas(rango)
    setPeriodo(p)
    setBarra(null)
  }

  return (
    <>
      <section className="card shadow-sm mb-4 p-4 gap-4">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <label className="block min-w-0 flex-1 basis-60">
            <span className="form-label">Producto o categoría</span>
            <select className="form-select" value={filtro} onChange={(e) => { setElegido(e.target.value); setVerTodos(false) }}>
              <option value="todo">Todos los productos</option>
              {categorias.map((c) => (
                <optgroup key={c} label={c || 'Sin categoría'}>
                  <option value={`c:${c}`}>{c || 'Sin categoría'} (todas juntas)</option>
                  {productos.filter((p) => p.categoria === c).map((p) => <option key={p.id} value={`p:${p.id}`}>{p.nombre}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 py-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={comparar} onChange={(e) => setComparar(e.target.checked)} />
            Comparar con el período anterior
          </label>
          <button type="button" className="btn btn-outline-secondary" disabled={!filas.length} onClick={() => descargarCsv(filas, rango)}>
            <Download className="size-4" aria-hidden /> Exportar a Excel
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Período">
          {PERIODOS.map(([p, texto]) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === periodo}
              onClick={() => elegirPeriodo(p)}
              className={'rounded-full border px-3 py-1.5 text-sm transition-colors ' + (p === periodo ? 'border-primary bg-primary/15 font-semibold' : 'text-muted-foreground hover:bg-muted')}
            >
              {texto}{cuentaFija[p] !== undefined && <strong className="ml-1.5 text-foreground">{cuentaFija[p]}</strong>}
            </button>
          ))}
        </div>
        {periodo === 'fechas' && <RangoFechas className="" valor={fechas} onAplicar={(f) => { setFechas(f); setBarra(null) }} />}
      </section>

      <Estado cargando={r.cargando && !r.datos} error={r.error} onReintentar={r.recargar} />
      {r.datos && (
        <div className={r.cargando ? 'opacity-50' : ''}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="card shadow-sm p-4 gap-1">
              <span className={TITULO}>Total de unidades</span>
              <div className="flex items-center justify-between gap-2"><strong className="text-3xl">{total}</strong><Chispa valores={barras.map((b) => b.total)} /></div>
              {comparar && <Cambio ahora={total} antes={totalPrevio} texto={textoPrevio} />}
            </div>
            <div className="card shadow-sm p-4 gap-1">
              <span className={TITULO}>Promedio por día</span>
              <strong className="text-3xl">{decimal(promedio)}</strong>
              {comparar && <Cambio ahora={promedio} antes={promedioPrevio} texto={dias === 1 ? textoPrevio : 'período anterior'} />}
              {vista === 'dia' && dias > 1 && mejor.total > 0 && <small className="mt-auto border-t pt-2 text-muted-foreground">Mejor día: {mejor.total} ({fechaCorta(deClave(mejor.id).getTime())})</small>}
            </div>
            <div className="card shadow-sm p-4 gap-1">
              <span className={TITULO}>Días con ventas</span>
              <div className="flex items-center justify-between gap-2"><span><strong className="text-3xl">{abiertos}</strong> <span className="text-muted-foreground">/ {dias}</span></span><Anillo parte={abiertos / dias} /></div>
              <small className="text-muted-foreground">Hubo ventas el {parte(abiertos, dias)} de los días</small>
            </div>
            <div className="card shadow-sm p-4 gap-1">
              <span className={TITULO + ' flex items-center justify-between'}>{unProducto ? 'Producto elegido' : 'Producto estrella'} <Star className="size-4 text-warning" fill="currentColor" aria-hidden /></span>
              <strong className="text-lg leading-tight">{estrella?.nombre ?? '—'}</strong>
              {estrella && (
                <small className="text-muted-foreground">
                  {estrella.cantidad} unidades ({unProducto ? `${parte(total, sumar(delRango.filter((f) => f.categoria === categoriaUno)))} de ${categoriaUno || 'su categoría'}` : `${parte(estrella.cantidad, total)} del total`})
                </small>
              )}
            </div>
          </div>

          <section className="card shadow-sm mb-4 p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg bg-muted p-1" role="group" aria-label="Agrupar">
                {VISTAS.map(([v, texto]) => (
                  <button key={v} type="button" aria-pressed={v === vista} onClick={() => { setVista(v); setBarra(null) }} className={'rounded-md px-3 py-1.5 text-sm font-medium ' + (v === vista ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{texto}</button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                {vista === 'dia' && promedio > 0 && <small className="flex items-center gap-2 text-muted-foreground"><span className="w-5 border-t border-dashed border-foreground/50" aria-hidden /> Promedio: {decimal(promedio)}</small>}
                <div className="inline-flex rounded-lg bg-muted p-1" role="group" aria-label="Tipo de gráfico">
                  {([[false, ChartColumn, 'Barras'], [true, ChartLine, 'Línea']] as const).map(([v, Ico, texto]) => (
                    <button key={texto} type="button" aria-label={texto} title={texto} aria-pressed={v === linea} onClick={() => setLinea(v)} className={'rounded-md p-1.5 ' + (v === linea ? 'bg-card shadow-sm' : 'text-muted-foreground')}><Ico className="size-4" /></button>
                  ))}
                </div>
              </div>
            </div>
            <GraficoBarras barras={barras} promedio={vista === 'dia' ? promedio : null} linea={linea} elegida={tocada?.id ?? null} onElegir={(id) => setBarra(id === barra ? null : id)} />
            {!tocada && <small className="mt-3 text-center text-muted-foreground">Tocá una barra para ver el detalle por hora{vista === 'dia' ? '. Los fines de semana van sombreados' : vista === 'semana' ? '. Cada semana va de lunes a domingo' : ''}.</small>}
            {tocada && (
              <div className="mt-4 rounded-lg bg-muted/60 p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <strong className="first-letter:uppercase">{tocada.titulo}: {tocada.total} unidades</strong>
                  <button type="button" className="btn btn-sm btn-link" onClick={() => setBarra(null)}>Ver todo</button>
                </div>
                {!horasTocada.length && <small className="text-muted-foreground">Sin ventas en este período</small>}
                {horasTocada.map((h) => (
                  <div key={h.texto} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-2 py-0.5 text-sm">
                    <span className="text-muted-foreground">{h.texto}</span>
                    <span className="h-2.5 rounded-r-[4px] bg-primary" style={{ width: `${(h.total / maxHora) * 100}%` }} />
                    <span className="text-right font-semibold">{h.total}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card shadow-sm p-4">
              <h3 className="text-base font-bold mb-0">Más vendidos</h3>
              <small className="mb-3 text-muted-foreground first-letter:uppercase">{tocada ? tocada.titulo : `${fechaCorta(desde.getTime())} al ${fechaCorta(masDias(fin, -1).getTime())}`}</small>
              {!lista.length && <p className="text-center text-muted-foreground py-6">Sin ventas en este período</p>}
              <div className="flex flex-col gap-3">
                {(verTodos ? lista : lista.slice(0, TOP)).map((p) => (
                  <div key={p.id}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate">{p.nombre}</span>
                      <span className="shrink-0"><strong>{p.cantidad}</strong> <span className="inline-block w-10 text-right text-muted-foreground">{parte(p.cantidad, totalLista)}</span></span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(p.cantidad / totalLista) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
              {lista.length > TOP && <button type="button" className="btn btn-sm btn-link mt-3 self-start" onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Ver menos' : `Ver los ${lista.length}`}</button>}
            </section>

            <section className="card shadow-sm p-4">
              <h3 className="text-base font-bold mb-0">Días y horas pico</h3>
              <small className="mb-3 text-muted-foreground">Unidades de todo el período elegido</small>
              {!franjas.length ? <p className="text-center text-muted-foreground py-6">Sin ventas en este período</p> : <MapaCalor franjas={franjas} />}
              {hayConclusion && franjaTop && (
                <div className="mt-4 flex gap-3 rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm">
                  <Lightbulb className="size-4 shrink-0 text-primary mt-0.5" aria-hidden />
                  <span>Los días más fuertes son {porDia[0].nombre} ({decimal(porDia[0].promedio)} unidades en promedio) y {porDia[1].nombre} ({decimal(porDia[1].promedio)}). La hora pico es de {franjaTop.frase}, con el {parte(franjaTop.total, total)}.</span>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  )
}
