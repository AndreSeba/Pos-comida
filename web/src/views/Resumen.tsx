import { useState } from 'react'
import { api } from '../api'
import type { Resumen as ResumenT } from '../types'
import { Estado, useCarga } from '../ui'
import { claveDia, deClave, fechaCorta, inicioDia, money, pct } from '../util'
import { RangoFechas, type Rango } from '../RangoFechas'
import { Icono } from '../Icono'

const DIA = 86_400_000
/** con más días que esto, el gráfico agrupa por semana para que las barras se puedan leer */
const MAX_BARRAS_DIA = 45

function Kpi({ titulo, valor, nota, tono = '', fondo = '' }: { titulo: string; valor: string; nota: string; tono?: string; fondo?: string }) {
  return (
    <div className="col-span-6 lg:col-span-4">
      <div className={'card shadow-sm h-full p-4 ' + fondo}>
        <span className="text-muted-foreground text-sm font-semibold">{titulo}</span>
        <strong className={'text-2xl ' + tono}>{valor}</strong>
        <small className="text-muted-foreground">{nota}</small>
      </div>
    </div>
  )
}

export default function Resumen({ moneda: m }: { moneda: string }) {
  const [rango, setRango] = useState<'hoy' | '7' | '30' | 'fechas'>('hoy')
  const [fechas, setFechas] = useState<Rango | null>(null)
  const hoy = inicioDia(Date.now())
  // al tocar «Fechas» se sigue viendo hoy hasta que se aplica un rango
  const elegido = rango === 'fechas' ? fechas : null
  const esHoy = rango === 'hoy' || (rango === 'fechas' && !fechas)
  const dias = elegido
    ? Math.round((deClave(elegido.hasta).getTime() - deClave(elegido.desde).getTime()) / DIA) + 1
    : esHoy ? 1 : Number(rango)
  const desde = elegido ? deClave(elegido.desde).getTime() : hoy - (dias - 1) * DIA
  const hasta = desde + dias * DIA
  // offset del dispositivo respecto a UTC, en minutos (Bolivia: -240)
  const offset = -new Date().getTimezoneOffset()

  const r = useCarga(
    () => api.get<ResumenT>(`/api/reportes/resumen?desde=${encodeURIComponent(new Date(desde).toISOString())}&hasta=${encodeURIComponent(new Date(hasta).toISOString())}&offsetMinutos=${offset}`),
    [desde, hasta],
  )
  const d = r.datos

  // en «Hoy» la utilidad se muestra como saldo acumulado del mes: lo que se gasta a la mañana
  // (antes de vender) se paga con lo ganado en días anteriores, sin mostrar un negativo engañoso
  const fh = new Date(hoy)
  const inicioMes = new Date(fh.getFullYear(), fh.getMonth(), 1).getTime()
  const mes = useCarga(
    () => esHoy
      ? api.get<ResumenT>(`/api/reportes/resumen?desde=${encodeURIComponent(new Date(inicioMes).toISOString())}&hasta=${encodeURIComponent(new Date(hasta).toISOString())}&offsetMinutos=${offset}`)
      : Promise.resolve(null),
    [esHoy],
  )

  const bruta = d ? d.ventas - d.costo : 0
  // enfoque de caja: los insumos se anotan como gasto, así que la utilidad es ventas menos todo lo pagado.
  // El costo de lo vendido queda solo como referencia (no se resta otra vez).
  const netaPeriodo = (d?.ventas ?? 0) - (d?.gastos ?? 0)
  const acumulado = esHoy && mes.datos ? mes.datos.ventas - mes.datos.gastos : null
  const neta = acumulado ?? netaPeriodo
  const notaNeta = acumulado === null
    ? 'ventas menos gastos'
    : netaPeriodo < 0
      ? `acumulado del mes · hoy ${money(netaPeriodo, m)} pagado de ganancias anteriores`
      : `acumulado del mes · hoy +${money(netaPeriodo, m)}`

  // un valor por día del rango (los días sin ventas cuentan 0)
  const serie = Array.from({ length: dias }, (_, i) => {
    const ini = desde + i * DIA
    const clave = claveDia(new Date(ini))
    const real = d?.porDia.find((x) => x.dia.slice(0, 10) === clave)
    return { ini, total: real?.total ?? 0 }
  })
  const porSemana = dias > MAX_BARRAS_DIA
  const barras: { ini: number; fin: number; total: number }[] = []
  for (const x of serie) {
    const ultima = barras[barras.length - 1]
    if (porSemana && ultima && new Date(x.ini).getDay() !== 1) {
      ultima.fin = x.ini
      ultima.total += x.total
    } else barras.push({ ini: x.ini, fin: x.ini, total: x.total })
  }
  const maxBarra = Math.max(1, ...barras.map((x) => x.total))

  return (
    <>
      <div className="btn-group w-full mb-4" role="group" aria-label="Período">
        {(['hoy', '7', '30', 'fechas'] as const).map((x) => (
          <button key={x} className={'btn btn-outline-primary' + (x === rango ? ' active' : '')} onClick={() => setRango(x)}>
            {x === 'hoy' ? 'Hoy' : x === 'fechas' ? 'Fechas' : `${x} días`}
          </button>
        ))}
      </div>

      {rango === 'fechas' && <RangoFechas valor={fechas} onAplicar={setFechas} />}

      <Estado cargando={r.cargando && !d} error={r.error} onReintentar={r.recargar} />

      {d && (
        <>
          <div className="grid grid-cols-12 gap-4 mb-4">
            <Kpi titulo="Ventas" valor={money(d.ventas, m)} nota={`${d.pedidos} pedidos`} />
            <Kpi titulo="Costo de lo vendido" valor={money(d.costo, m)} nota={`${pct(d.ventas ? (d.costo / d.ventas) * 100 : 0)} de las ventas`} />
            <Kpi titulo="Ganancia bruta" valor={money(bruta, m)} nota={`margen ${pct(d.ventas ? (bruta / d.ventas) * 100 : 0)} según tus costos`} tono="text-success" />
            <Kpi titulo="Gastos" valor={money(d.gastos, m)} nota={`${d.cantGastos} ${d.cantGastos === 1 ? 'registro' : 'registros'} (insumos incluidos)`} />
            <Kpi titulo={acumulado === null ? 'Utilidad neta' : 'Utilidad neta del mes'} valor={money(neta, m)} nota={notaNeta} fondo={neta >= 0 ? 'bg-success/10' : 'bg-destructive/10'} tono={neta >= 0 ? 'text-success' : 'text-destructive'} />
            <Kpi titulo="Ticket promedio" valor={money(d.pedidos ? d.ventas / d.pedidos : 0, m)} nota="por pedido" />
          </div>

          {dias > 1 && (
            <section className="card shadow-sm mb-4 p-4">
              <h3 className="text-base font-semibold font-bold">{porSemana ? 'Ventas por semana' : 'Ventas por día'}</h3>
              <div className="barras">
                {barras.map((x) => (
                  <div key={x.ini} className="barra" title={`${fechaCorta(x.ini)}${x.fin > x.ini ? ` al ${fechaCorta(x.fin)}` : ''}: ${money(x.total, m)}`}>
                    <div className="b" style={{ height: `${(x.total / maxBarra) * 100}%` }} />
                    {barras.length <= 10 && <small>{fechaCorta(x.ini)}</small>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 md:col-span-6">
              <section className="card shadow-sm p-4 h-full">
                <h3 className="text-base font-semibold font-bold">Más vendidos</h3>
                {!d.top.length && <p className="text-center text-muted-foreground py-6">Sin ventas en este período</p>}
                <div className="list-group list-group-flush">
                  {d.top.map((t) => (
                    <div key={t.nombre} className="list-group-item flex justify-between items-center gap-4 px-0 bg-transparent">
                      <span>{t.nombre} <small className="text-muted-foreground">×{t.cantidad}</small></span>
                      <span>{money(t.total, m)} <small className="text-muted-foreground">(+{money(t.ganancia, m)})</small></span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            <div className="col-span-12 md:col-span-6">
              <section className="card shadow-sm p-4 h-full">
                <h3 className="text-base font-semibold font-bold">Cómo te pagaron</h3>
                <div className="list-group list-group-flush">
                  {([['billete', 'Efectivo', d.efectivo], ['qr', 'QR', d.qr], ['tarjeta', 'Tarjeta', d.tarjeta]] as const).map(([ico, nombre, valor]) => (
                    <div key={nombre} className="list-group-item flex justify-between items-center gap-4 px-0 bg-transparent">
                      <span className="inline-flex items-center gap-2"><Icono nombre={ico} size={18} /> {nombre}</span>
                      <strong>{money(valor, m)}</strong>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </>
  )
}
