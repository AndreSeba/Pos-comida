import { Icono } from '../Icono'
import type { Pedido, Venta } from '../types'
import { Estado } from '../ui'
import { horaCorta, money } from '../util'

const haceCuanto = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (min < 1) return 'ahora'
  if (min < 60) return `hace ${min} min`
  return `hace ${Math.floor(min / 60)} h ${min % 60} min`
}

interface Carga<T> {
  datos: T[] | null
  cargando: boolean
  error: string
  recargar: () => Promise<void>
}

/** Pedidos abiertos: lo que se tomó y todavía no se cobró. Se actualiza solo cada pocos segundos. */
export function ListaPedidos({
  pedidos, moneda: m, puedeCobrar, onAbrir, onCobrar, onCancelar, onConfirmar, onRechazar, onSinStock,
}: {
  pedidos: Carga<Pedido>
  moneda: string
  puedeCobrar: boolean
  onAbrir: (p: Pedido) => void
  onCobrar: (p: Pedido) => void
  onCancelar: (p: Pedido) => void
  onConfirmar: (p: Pedido) => void
  onRechazar: (p: Pedido) => void
  onSinStock: (p: Pedido, productoId: number, nombre: string) => void
}) {
  const lista = pedidos.datos ?? []
  // lo que pidieron los clientes desde su mesa va primero: hay que aceptarlo antes de preparar o cobrar
  const porConfirmar = lista.filter((p) => p.estado === 'PorConfirmar')
  return (
    <div className="pos-lista p-4">
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-lg font-semibold mb-0">Pedidos abiertos <span className="text-muted-foreground text-base">({lista.length - porConfirmar.length})</span></h2>
        <button className="btn btn-sm btn-outline-secondary inline-flex items-center gap-1" onClick={() => void pedidos.recargar()}>
          <Icono nombre="refrescar" size={16} /> Actualizar
        </button>
      </div>
      <Estado cargando={pedidos.cargando && !pedidos.datos} error={pedidos.error} onReintentar={pedidos.recargar} />
      {pedidos.datos && !lista.length && (
        <p className="text-center text-muted-foreground py-12">No hay pedidos abiertos. Los que se tomen aparecen aquí para cobrarlos al final.</p>
      )}
      {porConfirmar.length > 0 && (
        <div className="mb-6">
          <h3 className="text-base font-semibold uppercase text-amber-700 dark:text-amber-400 mb-2">Pedidos de clientes por aceptar ({porConfirmar.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {porConfirmar.map((p) => (
              <div key={p.id} className="col">
                <article className="card shadow-sm h-full border-warning border-2">
                  <div className="card-body flex flex-col gap-2">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <strong className="text-xl">{p.etiqueta}</strong> <span className="badge bg-warning text-black">Cliente · #{p.numero}</span>
                        {p.cliente && <div className="font-semibold">{p.cliente}</div>}
                        <div className="text-sm text-muted-foreground">{haceCuanto(p.creado)}</div>
                      </div>
                      <strong className="text-xl shrink-0">{money(p.total, m)}</strong>
                    </div>
                    <ul className="list-none p-0 m-0 mb-0">
                      {p.items.map((i) => (
                        <li key={i.productoId} className="flex justify-between items-center gap-2 py-1 border-b">
                          <span className={i.disponible ? '' : 'text-destructive line-through'}>{i.cantidad} × {i.nombre}</span>
                          <button className="btn btn-sm btn-outline-danger py-0 shrink-0" onClick={() => onSinStock(p, i.productoId, i.nombre)} title="Quitar del pedido, marcar agotado y avisar al cliente">No hay</button>
                        </li>
                      ))}
                    </ul>
                    {p.nota && <div className="text-sm italic text-muted-foreground">“{p.nota}”</div>}
                    {p.aviso && <div className="text-sm text-muted-foreground">Aviso al cliente: {p.aviso}</div>}
                    <div className="flex flex-wrap gap-2 mt-auto pt-1">
                      <button className="btn btn-sm btn-primary grow" onClick={() => onConfirmar(p)}>Aceptar</button>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => onAbrir(p)}>Editar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => onRechazar(p)}>Rechazar</button>
                    </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>
      )}
      {lista.length > porConfirmar.length && porConfirmar.length > 0 && <h3 className="text-base font-semibold uppercase text-muted-foreground mb-2">Cuentas abiertas</h3>}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {lista.filter((p) => p.estado !== 'PorConfirmar').map((p) => {
          const faltan = p.items.filter((i) => !i.disponible)
          return (
            <div key={p.id} className="col">
              <article className="card shadow-sm h-full">
                <div className="card-body flex flex-col gap-2">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <strong className="text-xl">#{p.numero}</strong>
                      {p.etiqueta && <span className="text-xl"> · {p.etiqueta}</span>}
                      {p.deMesa && <span className="badge bg-info text-white ml-2">QR</span>}
                      <div className="text-sm text-muted-foreground">{p.deMesa && p.cliente ? `${p.cliente} · ` : ''}{p.mesero} · {haceCuanto(p.creado)}</div>
                    </div>
                    <strong className="text-xl shrink-0">{money(p.total, m)}</strong>
                  </div>
                  <ul className="list-none p-0 m-0 mb-0 text-sm">
                    {p.items.map((i) => (
                      <li key={i.productoId} className={'flex justify-between items-center gap-2 ' + (i.disponible ? '' : 'text-destructive line-through')}>
                        <span>{i.cantidad} × {i.nombre}</span>
                        {p.deMesa && <button className="btn btn-sm btn-link text-destructive p-0 shrink-0" onClick={() => onSinStock(p, i.productoId, i.nombre)}>No hay</button>}
                      </li>
                    ))}
                  </ul>
                  {p.nota && <div className="text-sm italic text-muted-foreground">“{p.nota}”</div>}
                  {faltan.length > 0 && (
                    <div className="alert alert-warning py-1 px-2 mb-0 text-sm">
                      {faltan.length === 1 ? 'Un producto ya no está disponible.' : `${faltan.length} productos ya no están disponibles.`} Ábrelo y quítalo para poder cobrar.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 mt-auto pt-1">
                    <button className="btn btn-sm btn-outline-secondary grow" onClick={() => onAbrir(p)}>Editar / agregar</button>
                    {puedeCobrar && (
                      <button className="btn btn-sm btn-primary grow" disabled={faltan.length > 0} onClick={() => onCobrar(p)}>Cobrar</button>
                    )}
                    <button className="btn btn-sm btn-outline-danger" onClick={() => onCancelar(p)} aria-label={`Cancelar el pedido ${p.numero}`}>
                      <Icono nombre="x" size={16} />
                    </button>
                  </div>
                </div>
              </article>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Ventas ya cobradas que falta entregar. */
export function ListaEntregas({
  entregas, moneda: m, onEntregar,
}: {
  entregas: Carga<Venta>
  moneda: string
  onEntregar: (v: Venta) => void
}) {
  const lista = entregas.datos ?? []
  return (
    <div className="pos-lista p-4">
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-lg font-semibold mb-0">Por entregar <span className="text-muted-foreground text-base">({lista.length})</span></h2>
        <button className="btn btn-sm btn-outline-secondary inline-flex items-center gap-1" onClick={() => void entregas.recargar()}>
          <Icono nombre="refrescar" size={16} /> Actualizar
        </button>
      </div>
      <Estado cargando={entregas.cargando && !entregas.datos} error={entregas.error} onReintentar={entregas.recargar} />
      {entregas.datos && !lista.length && <p className="text-center text-muted-foreground py-12">No hay entregas pendientes.</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {lista.map((v) => (
          <div key={v.id} className="col">
            <article className="card shadow-sm h-full">
              <div className="card-body flex flex-col gap-2">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <strong className="text-xl">{v.etiqueta || `Venta #${v.id}`}</strong>
                    <div className="text-sm text-muted-foreground">Cobrado {horaCorta(v.fecha)} · {haceCuanto(v.fecha)}</div>
                  </div>
                  <span className="badge bg-success text-white shrink-0">Pagado · {money(v.total, m)}</span>
                </div>
                <ul className="list-none p-0 m-0 mb-0 text-sm">
                  {v.items.map((i) => <li key={i.productoId}>{i.cantidad} × {i.nombre}</li>)}
                </ul>
                {v.nota && <div className="text-sm italic text-muted-foreground">“{v.nota}”</div>}
                <button className="btn btn-primary mt-auto inline-flex items-center justify-center gap-2" onClick={() => onEntregar(v)}>
                  <Icono nombre="check" size={18} /> Entregado
                </button>
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  )
}
