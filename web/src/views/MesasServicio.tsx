import { useEffect, useState } from 'react'
import { api } from '../api'
import type { MesaServicio } from '../types'
import { Estado, avisar, avisarError, confirmar } from '../ui'
import { horaCorta } from '../util'

interface Carga<T> {
  datos: T[] | null
  cargando: boolean
  error: string
  recargar: () => Promise<void>
}

/**
 * El servicio del día. Cuando los clientes se sientan, el personal toca «Abrir mesa»: durante unos minutos entra solo quien escanee el QR.
 * Si alguien escanea después (o con la mesa libre), le aparece aquí como solicitud y se le deja entrar con un toque. El QR de ayer no sirve:
 * para pedir hay que haber entrado a la sesión de hoy, y la sesión termina al cobrar la cuenta.
 */
export function ListaMesas({ mesas, conPermiso }: { mesas: Carga<MesaServicio>; conPermiso: boolean }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [])

  const lista = (mesas.datos ?? []).filter((m) => m.activa)

  const llamar = async (ruta: string, exito: string) => {
    try {
      await api.post(`/api/mesas-servicio/${ruta}`, {})
      avisar(exito)
    } catch (e) {
      avisarError(e)
    } finally {
      void mesas.recargar()
    }
  }

  const cerrar = async (m: MesaServicio) => {
    if (!(await confirmar({ titulo: `¿Cerrar ${m.nombre}?`, mensaje: 'Sus celulares dejan de poder pedir y los pedidos que todavía no aceptaste se cancelan. La cuenta abierta sigue para cobrarla.', aceptar: 'Cerrar mesa', tono: 'aviso' }))) return
    void llamar(`${m.id}/cerrar`, `${m.nombre} cerrada`)
  }

  const abrir = async (m: MesaServicio) => {
    if (m.abierta && !(await confirmar({ titulo: `${m.nombre} ya está abierta`, mensaje: 'Si la abres de nuevo, los celulares actuales tendrán que volver a entrar.', aceptar: 'Abrir de nuevo', tono: 'aviso' }))) return
    void llamar(`${m.id}/abrir`, `${m.nombre} abierta: quien escanee su QR en los próximos minutos entra solo`)
  }

  return (
    <div className="pos-lista p-4">
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-lg font-semibold mb-0">Mesas <span className="text-muted-foreground text-base">({lista.filter((m) => m.abierta).length} abiertas)</span></h2>
      </div>
      <p className="text-muted-foreground text-sm">
        {conPermiso ? (
          <>
            Toca <strong>Abrir mesa</strong> cuando se sienten los clientes: quien escanee el QR en los próximos minutos entra solo. Si alguien llega después,
            te aparece aquí para dejarlo entrar. Sin entrar no se puede pedir, aunque se tenga el QR de otro día.
          </>
        ) : (
          <>
            Los clientes entran solos: escanean el QR de su mesa, escriben su nombre y ya pueden pedir. Aquí ves qué mesas tienen gente y puedes{' '}
            <strong>cerrar</strong> una para que sus celulares dejen de pedir. Al cobrar la cuenta la mesa se cierra sola.
          </>
        )}
      </p>
      <Estado cargando={mesas.cargando && !mesas.datos} error={mesas.error} onReintentar={mesas.recargar} />
      {mesas.datos && !lista.length && <p className="text-center text-muted-foreground py-12">Todavía no hay mesas. El administrador las crea en Administración → Mesas.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {lista.map((m) => {
          const entradaAbierta = !!m.ingresoHasta && new Date(m.ingresoHasta).getTime() > ahora
          return (
            <div key={m.id} className="col">
              <article className={'card shadow-sm h-full' + (m.solicitudes.length ? ' border-warning border-2' : m.abierta ? ' border-success border-2' : '')}>
                <div className="card-body flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <strong className="text-xl">{m.nombre}</strong>
                    {m.abierta ? <span className="badge bg-success text-white">Abierta</span> : <span className="badge bg-muted-foreground text-background">Libre</span>}
                  </div>

                  {m.solicitudes.map((s) => (
                    <div key={s.id} className="border border-warning rounded-md p-2 bg-warning/10">
                      <div className="font-semibold">{s.nombre} quiere entrar</div>
                      <div className="flex gap-2 mt-1">
                        <button className="btn btn-sm btn-primary grow" onClick={() => void llamar(`solicitudes/${s.id}/aceptar`, `${s.nombre} entró a ${m.nombre}`)}>Dejar entrar</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => void llamar(`solicitudes/${s.id}/rechazar`, `No se dejó entrar a ${s.nombre}`)}>No</button>
                      </div>
                    </div>
                  ))}

                  {m.abierta ? (
                    <>
                      <div className="text-sm text-muted-foreground">
                        Desde las {m.desde ? horaCorta(m.desde) : ''} · {m.clientes} {m.clientes === 1 ? 'celular' : 'celulares'}
                        {m.pendientes > 0 && <span className="badge bg-warning text-black ml-2">{m.pendientes} por aceptar</span>}
                      </div>
                      <div className={'text-sm ' + (entradaAbierta ? 'text-success font-semibold' : 'text-muted-foreground')}>
                        {entradaAbierta ? `Entrada abierta hasta las ${horaCorta(m.ingresoHasta!)}` : 'Entrada cerrada: quien llegue pide permiso'}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-auto">
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => void llamar(`${m.id}/permitir-ingreso`, `Entrada abierta en ${m.nombre}`)}>Dejar entrar</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => cerrar(m)}>Cerrar mesa</button>
                      </div>
                    </>
                  ) : (
                    <button className="btn btn-primary mt-auto" onClick={() => abrir(m)}>Abrir mesa</button>
                  )}
                </div>
              </article>
            </div>
          )
        })}
      </div>
    </div>
  )
}
