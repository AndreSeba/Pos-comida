import { useEffect, useMemo, useState } from 'react'
import { api, mensajeError } from '../api'
import { Icono } from '../Icono'
import { LogoNegocio } from '../Personalizar'
import type { Carta, CartaProducto, ConfigPublica, MesaCarta, PedidoMesa } from '../types'
import { Modal, avisar, avisarError, useCarga, useMarca, confirmar } from '../ui'
import { money } from '../util'
import { Cantidad } from './PaginaCarta'

const CLAVE_CLIENTE = 'pos-cliente'
const CLAVE_NOMBRE = 'pos-cliente-nombre'
let enMemoria = ''

/** Un código anónimo por celular: con él cada cliente solo ve y corrige sus propios pedidos. No es un dato personal. */
function codigoCliente(): string {
  const nuevo = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    let c = localStorage.getItem(CLAVE_CLIENTE)
    if (!c || !/^[A-Za-z0-9-]{16,40}$/.test(c)) {
      c = nuevo()
      localStorage.setItem(CLAVE_CLIENTE, c)
    }
    return c
  } catch {
    return (enMemoria ||= nuevo()) // navegación privada: dura mientras la página esté abierta
  }
}

/** El nombre que el cliente puso la última vez en este celular, para no escribirlo en cada pedido. */
function nombreGuardado(): string {
  try {
    return localStorage.getItem(CLAVE_NOMBRE) ?? ''
  } catch {
    return ''
  }
}

const ESTADOS: Record<PedidoMesa['estado'], { texto: string; clase: string }> = {
  PorConfirmar: { texto: 'Esperando que el personal lo acepte', clase: 'bg-warning text-black' },
  Abierto: { texto: 'Aceptado · lo estamos preparando', clase: 'bg-success text-white' },
  Unido: { texto: 'Aceptado · se sumó a tu cuenta', clase: 'bg-success text-white' },
  Cobrado: { texto: 'Pagado', clase: 'bg-muted-foreground text-background' },
  Cancelado: { texto: 'Cancelado', clase: 'bg-destructive text-white' },
}

const SEGUNDOS_ACTUALIZAR = 6

/**
 * Lo que ve el cliente al escanear el QR de su mesa. Tres pasos de seguridad: el enlace trae un código secreto de la mesa (no hay forma
 * de llegar a otra cambiándolo); el QR es fijo y queda en el historial, así que además hace falta que el personal haya abierto la mesa y
 * poner el código corto de esa sesión; y al pagar la cuenta la sesión termina y el enlace de hoy deja de servir.
 */
export default function PaginaMesa({ token }: { token: string }) {
  const cliente = useMemo(() => codigoCliente(), [])
  const mesaApi = useMemo(() => api.mesa(cliente, token), [cliente, token])
  const ruta = `/api/publico/mesa/${encodeURIComponent(token)}`
  const r = useCarga(() => mesaApi.get<MesaCarta>(ruta), [token])
  const pub = useCarga(() => mesaApi.get<ConfigPublica>('/api/config/publica'))
  const datos = r.datos
  useMarca(datos?.carta ?? pub.datos)

  useEffect(() => {
    document.title = datos ? `${datos.mesa} · ${datos.carta?.negocio ?? pub.datos?.negocio ?? 'Pedir desde la mesa'}` : 'Pedir desde la mesa'
  }, [datos, pub.datos])

  // el estado (mesa abierta, pedido aceptado, sin stock…) se actualiza solo
  const { recargar } = r
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void recargar()
    }, SEGUNDOS_ACTUALIZAR * 1000)
    return () => window.clearInterval(t)
  }, [recargar])

  if (r.error && !datos)
    return (
      <main className="min-h-screen flex items-center justify-center p-4 text-center">
        <div>
          <div className="mb-4 text-muted-foreground"><Icono nombre="carta" size={48} /></div>
          <h1 className="text-xl font-semibold">No pudimos abrir esta mesa</h1>
          <p className="text-muted-foreground">{r.error}</p>
          {!r.error.includes('ya no es válido') && <button className="btn btn-outline-secondary" onClick={() => void recargar()}>Reintentar</button>}
        </div>
      </main>
    )
  if (!datos) return <p className="text-center text-muted-foreground py-12">Abriendo tu mesa…</p>

  if (datos.estado !== 'Activa' || !datos.carta)
    return <Entrada datos={datos} logo={pub.datos?.logo ?? null} negocio={pub.datos?.negocio ?? ''} ruta={ruta} mesaApi={mesaApi} recargar={recargar} />

  return (
    <>
      {r.error && <div className="alert alert-warning text-center rounded-0 mb-0 py-2 text-sm">Sin conexión con el local. Reintentando… tu pedido no se pierde.</div>}
      <Pedir datos={datos} carta={datos.carta} ruta={ruta} mesaApi={mesaApi} recargar={recargar} />
    </>
  )
}

type MesaApi = ReturnType<typeof api.mesa>

/** Antes de poder pedir: escribir el nombre para entrar, esperar que el personal deje entrar, o ver que no se pudo. */
function Entrada({ datos, logo, negocio, ruta, mesaApi, recargar }: { datos: MesaCarta; logo: string | null; negocio: string; ruta: string; mesaApi: MesaApi; recargar: () => Promise<void> }) {
  const [nombre, setNombre] = useState(nombreGuardado)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const entrar = async () => {
    if (!nombre.trim() || enviando) return
    setEnviando(true)
    setError('')
    try {
      try {
        localStorage.setItem(CLAVE_NOMBRE, nombre.trim())
      } catch {
        /* navegación privada: se vuelve a pedir la próxima vez */
      }
      await mesaApi.post<MesaCarta>(`${ruta}/entrar`, { nombre: nombre.trim() })
      await recargar()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="text-center" style={{ maxWidth: 380, width: '100%' }}>
        <div className="flex justify-center mb-4"><LogoNegocio logo={logo} tam={72} /></div>
        {negocio && <p className="text-muted-foreground mb-0">{negocio}</p>}
        <h1 className="text-2xl font-semibold mb-4">{datos.mesa}</h1>
        {datos.estado === 'Entrar' ? (
          <>
            <p className="text-xl mb-1">¿A nombre de quién pedimos?</p>
            <p className="text-muted-foreground">{datos.mensaje}</p>
            <input
              className="form-control form-control-lg text-center mb-2"
              value={nombre}
              maxLength={40}
              autoFocus
              autoComplete="given-name"
              aria-label="Tu nombre"
              placeholder="Tu nombre"
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void entrar()}
            />
            {error && <div className="alert alert-danger py-2 text-sm">{error}</div>}
            <button className="btn btn-primary btn-lg w-full" disabled={!nombre.trim() || enviando} onClick={() => void entrar()}>
              {enviando ? 'Entrando…' : 'Entrar a la mesa'}
            </button>
          </>
        ) : datos.estado === 'Pendiente' ? (
          <>
            <p className="text-xl mb-1">Esperando al personal…</p>
            <p className="text-muted-foreground">{datos.mensaje}</p>
            <div className="spinner-border spinner-border-sm text-muted-foreground" role="status" aria-label="Esperando" />
          </>
        ) : (
          <>
            <p className="text-xl mb-1">No pudimos dejarte entrar</p>
            <p className="text-muted-foreground">{datos.mensaje}</p>
          </>
        )}
      </div>
    </main>
  )
}

/** Ya con la mesa abierta y el código puesto: la carta, el carrito y «Mis pedidos». */
function Pedir({ datos, carta, ruta, mesaApi, recargar }: { datos: MesaCarta; carta: Carta; ruta: string; mesaApi: MesaApi; recargar: () => Promise<void> }) {
  const [carrito, setCarrito] = useState<Record<number, number>>({})
  const [nota, setNota] = useState('')
  const [filtro, setFiltro] = useState('Todo')
  const [pidiendo, setPidiendo] = useState(false)
  const [verPedidos, setVerPedidos] = useState(false)
  const [editando, setEditando] = useState<PedidoMesa | null>(null)
  const [enviando, setEnviando] = useState(false)

  const productos = useMemo(() => carta.categorias.flatMap((c) => c.productos), [carta])
  const lineas = Object.entries(carrito)
    .map(([id, cantidad]) => ({ producto: productos.find((p) => p.id === Number(id)), cantidad }))
    .filter((l): l is { producto: CartaProducto; cantidad: number } => !!l.producto && l.cantidad > 0)
  // si algo se acaba mientras el cliente arma su pedido, queda marcado y no se cuenta ni se envía hasta que lo quite
  const agotadasEnPedido = lineas.filter((l) => l.producto.agotado)
  const unidades = lineas.reduce((s, l) => s + (l.producto.agotado ? 0 : l.cantidad), 0)
  const total = lineas.reduce((s, l) => s + (l.producto.agotado ? 0 : (l.producto.precio ?? 0) * l.cantidad), 0)

  const cambiar = (id: number, delta: number) =>
    setCarrito((c) => {
      const n = Math.max(0, Math.min(20, (c[id] || 0) + delta))
      const copia = { ...c }
      if (n === 0) delete copia[id]
      else copia[id] = n
      return copia
    })

  const m = carta.moneda
  const pedidos = datos.pedidos
  const activos = pedidos.filter((p) => p.estado === 'PorConfirmar' || p.estado === 'Abierto' || p.estado === 'Unido')
  const conAviso = pedidos.filter((p) => p.estado === 'PorConfirmar' && p.aviso)
  const visibles = carta.categorias.filter((c) => filtro === 'Todo' || c.nombre === filtro)

  const limpiar = () => {
    setCarrito({})
    setNota('')
    setEditando(null)
    setPidiendo(false)
  }

  const enviar = async () => {
    if (!unidades || agotadasEnPedido.length > 0 || enviando) return
    setEnviando(true)
    try {
      const cuerpo = { nota: nota.trim(), items: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })) }
      if (editando) await mesaApi.put<PedidoMesa>(`${ruta}/pedidos/${editando.id}`, cuerpo)
      else await mesaApi.post<PedidoMesa>(`${ruta}/pedidos`, cuerpo)
      avisar(editando ? 'Cambios guardados. El personal verá tu pedido corregido.' : '¡Pedido enviado! El personal lo va a confirmar.')
      limpiar()
      setVerPedidos(true)
      void recargar()
    } catch (e) {
      avisarError(e)
      void recargar()
    } finally {
      setEnviando(false)
    }
  }

  const corregir = (p: PedidoMesa) => {
    const disponibles = new Set(productos.filter((x) => !x.agotado).map((x) => x.id))
    const nuevo: Record<number, number> = {}
    let quitados = 0
    for (const i of p.items) {
      if (disponibles.has(i.productoId)) nuevo[i.productoId] = i.cantidad
      else quitados++
    }
    setCarrito(nuevo)
    setNota(p.nota)
    setEditando(p)
    setVerPedidos(false)
    setPidiendo(true)
    if (quitados) avisar(`Se quitaron ${quitados} producto(s) que ya no están disponibles.`, 'error')
  }

  const cancelar = async (p: PedidoMesa) => {
    if (!(await confirmar({ titulo: '¿Cancelar este pedido?', mensaje: 'El personal ya no lo verá.', aceptar: 'Sí, cancelar' }))) return
    try {
      await mesaApi.del(`${ruta}/pedidos/${p.id}`)
      avisar('Pedido cancelado')
    } catch (e) {
      avisarError(e)
    } finally {
      void recargar()
    }
  }

  return (
    <div className="carta-publica">
      <header className="bg-background border-b">
        <div className="mx-auto w-full max-w-6xl px-4 py-4 flex items-center gap-4">
          <LogoNegocio logo={carta.logo} tam={48} />
          <div className="min-w-0 grow">
            <h1 className="text-lg font-semibold mb-0 truncate">{carta.negocio}</h1>
            <p className="mb-0 font-semibold">{datos.mesa}</p>
          </div>
          <button className="btn btn-outline-secondary relative" onClick={() => setVerPedidos(true)}>
            Mis pedidos
            {activos.length > 0 && <span className="badge bg-primary text-primary-foreground ml-2">{activos.length}</span>}
          </button>
        </div>
        {carta.categorias.length > 1 && (
          <div className="mx-auto w-full max-w-6xl px-4 pb-2 flex gap-2 overflow-auto">
            {['Todo', ...carta.categorias.map((c) => c.nombre)].map((n) => (
              <button key={n} className={'btn btn-sm rounded-full shrink-0 ' + (n === filtro ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setFiltro(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </header>

      {conAviso.length > 0 && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4">
          {conAviso.map((p) => (
            <div key={p.id} className="alert alert-warning flex items-center justify-between gap-2 mb-2">
              <span><strong>Pedido #{p.numero}:</strong> {p.aviso}. Puedes corregirlo.</span>
              <button className="btn btn-sm btn-warning shrink-0" onClick={() => corregir(p)}>Corregir</button>
            </div>
          ))}
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl px-4 py-4 pb-12">
        {!carta.categorias.length && <p className="text-center text-muted-foreground py-12">Todavía no hay productos en la carta.</p>}
        {visibles.map((cat) => (
          <section key={cat.nombre} className="mb-4">
            <h2 className="text-base font-semibold uppercase text-muted-foreground font-bold mb-2">{cat.nombre}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {cat.productos.map((p) => (
                <div key={p.id} className="col">
                  <article className={'card h-full shadow-sm overflow-hidden carta-item' + (p.agotado ? ' opacity-50' : '')}>
                    <div className="carta-foto">
                      {p.imagenes.length > 0 ? <img src={p.imagenes[0]} alt={p.nombre} loading="lazy" className="foto-carta" /> : <div className="sin-foto"><Icono nombre={p.icono} size={48} /></div>}
                      {p.agotado && <span className="badge bg-zinc-800 text-white absolute top-0 left-0 m-2 w-auto h-auto">Agotado</span>}
                    </div>
                    <div className="card-body flex flex-col gap-1 py-2 px-4 min-w-0">
                      <h3 className="text-base font-semibold mb-0">{p.nombre}</h3>
                      {p.descripcion && <p className="text-sm text-muted-foreground mb-1 carta-desc">{p.descripcion}</p>}
                      <div className="mt-auto flex justify-between items-center gap-2">
                        {p.precio !== null ? <strong className="text-base">{money(p.precio, m)}</strong> : <span />}
                        {p.agotado ? <span className="text-sm text-muted-foreground">Se acabó por hoy</span> : <Cantidad n={carrito[p.id] || 0} nombre={p.nombre} cambiar={(d) => cambiar(p.id, d)} />}
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </section>
        ))}
      </main>

      {unidades > 0 && !pidiendo && (
        <button className="fab-carta btn btn-primary btn-lg shadow-md flex items-center justify-center gap-2" onClick={() => setPidiendo(true)}>
          <Icono nombre="carrito" size={22} /> {editando ? 'Terminar corrección' : 'Ver mi pedido'} ({unidades}) · {money(total, m)}
        </button>
      )}

      {pidiendo && (
        <Modal
          titulo={editando ? `Corregir pedido #${editando.numero}` : 'Tu pedido'}
          onCerrar={() => (editando ? limpiar() : setPidiendo(false))}
          pie={
            <button className="btn btn-primary grow" disabled={!unidades || agotadasEnPedido.length > 0 || enviando} onClick={() => void enviar()}>
              {enviando ? 'Enviando…' : editando ? 'Guardar cambios' : 'Enviar pedido'}
            </button>
          }
        >
          <div className="list-group list-group-flush mb-4">
            {lineas.map(({ producto, cantidad }) => (
              <div key={producto.id} className="list-group-item flex items-center gap-2 px-0 bg-transparent">
                <div className="grow min-w-0">
                  {producto.nombre}
                  {producto.agotado ? <small className="block text-destructive font-semibold">Se acabó: quítalo para poder enviar</small> : producto.precio !== null && <small className="block text-muted-foreground">{money(producto.precio, m)}</small>}
                </div>
                <Cantidad n={cantidad} nombre={producto.nombre} cambiar={(d) => cambiar(producto.id, d)} variante="secondary" />
              </div>
            ))}
            {!lineas.length && <p className="text-center text-muted-foreground py-4 mb-0">Tu pedido está vacío.</p>}
          </div>
          <div className="flex justify-between text-xl mb-4"><span>Total</span><strong>{money(total, m)}</strong></div>
          <label className="form-label text-sm font-semibold text-muted-foreground mb-1" htmlFor="mesa-nota">Nota (opcional)</label>
          <input id="mesa-nota" className="form-control" value={nota} maxLength={200} placeholder="Sin cebolla, sin picante…" onChange={(e) => setNota(e.target.value)} />
          <p className="text-sm text-muted-foreground mt-4 mb-0">
            Tu pedido le llega al personal del local, que lo acepta antes de prepararlo. El pago se hace en la caja al terminar.
          </p>
        </Modal>
      )}

      {verPedidos && (
        <Modal titulo="Mis pedidos" onCerrar={() => setVerPedidos(false)}>
          {!pedidos.length && <p className="text-center text-muted-foreground py-4 mb-0">Todavía no hiciste ningún pedido desde este celular.</p>}
          <div className="flex flex-col gap-4">
            {pedidos.map((p) => {
              const e = ESTADOS[p.estado]
              return (
                <article key={p.id} className="border rounded-md p-4">
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <strong>Pedido #{p.numero}{p.nombre && ` · ${p.nombre}`}</strong>
                    <span className={`badge ${e.clase}`}>{e.texto}</span>
                  </div>
                  <ul className="list-none p-0 m-0 text-sm mb-2">
                    {p.items.map((i) => <li key={i.productoId}>{i.cantidad} × {i.nombre}</li>)}
                  </ul>
                  {p.nota && <div className="text-sm italic text-muted-foreground mb-2">“{p.nota}”</div>}
                  {p.aviso && <div className={'alert py-1 px-2 text-sm mb-2 ' + (p.estado === 'Cancelado' ? 'alert-danger' : 'alert-warning')}>{p.aviso}</div>}
                  <div className="flex items-center justify-between gap-2">
                    <strong>{money(p.total, m)}</strong>
                    {p.estado === 'PorConfirmar' && (
                      <div className="flex gap-2">
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => corregir(p)}>Corregir</button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => void cancelar(p)}>Cancelar</button>
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </Modal>
      )}
    </div>
  )
}
