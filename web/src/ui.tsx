import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { mensajeError } from './api'
import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'
import { Button } from './components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './components/ui/dialog'
import { cn } from './lib/utils'
import { fijarMarca } from './tema'
import type { Config } from './types'

/* ------------------------------ avisos ------------------------------ */
type Aviso = { id: number; texto: string; tipo: 'ok' | 'error' }
const avisos = new Set<(a: Aviso) => void>()
let contador = 0

export function avisar(texto: string, tipo: Aviso['tipo'] = 'ok') {
  const a = { id: ++contador, texto, tipo }
  avisos.forEach((f) => f(a))
}
export const avisarError = (e: unknown) => avisar(mensajeError(e), 'error')

/* ------------------------------ confirmaciones (reemplazan al confirm() del navegador) ------------------------------ */
export type OpcionesConfirmar = {
  titulo: string
  mensaje?: string
  /** texto del botón que confirma */
  aceptar?: string
  /** texto del botón que se arrepiente */
  rechazar?: string
  /** peligro (rojo, para borrar o anular) o aviso (color de la marca) */
  tono?: 'peligro' | 'aviso'
}
type Pregunta = OpcionesConfirmar & { id: number; resolver: (ok: boolean) => void }
const preguntas = new Set<(p: Pregunta) => void>()

/** Pregunta con una ventana propia; devuelve true si la persona acepta. Uso: `if (!(await confirmar({ titulo: '…' }))) return` */
export function confirmar(o: OpcionesConfirmar): Promise<boolean> {
  return new Promise((resolver) => {
    if (!preguntas.size) return resolver(window.confirm([o.titulo, o.mensaje].filter(Boolean).join('\n\n')))
    const p: Pregunta = { ...o, id: ++contador, resolver }
    preguntas.forEach((f) => f(p))
  })
}

function Confirmacion() {
  const [cola, setCola] = useState<Pregunta[]>([])
  useEffect(() => {
    const f = (p: Pregunta) => setCola((c) => [...c, p])
    preguntas.add(f)
    return () => {
      preguntas.delete(f)
    }
  }, [])
  const actual = cola[0]
  const responder = useCallback(
    (ok: boolean) => {
      if (!actual) return
      actual.resolver(ok)
      setCola((c) => c.slice(1))
    },
    [actual],
  )
  const peligro = (actual?.tono ?? 'peligro') === 'peligro'
  return (
    <Dialog open={!!actual} onOpenChange={(abierto) => !abierto && responder(false)}>
      <DialogContent cerrar={false} className="max-w-sm items-center gap-0 rounded-2xl p-7 text-center" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className={cn('mx-auto mb-4 grid size-16 place-items-center rounded-full', peligro ? 'bg-destructive/15 text-destructive' : 'bg-primary/15 text-primary')}>
          <TriangleAlert className="size-8" />
        </div>
        <DialogHeader className="items-center pr-0">
          <DialogTitle className="text-lg leading-snug">{actual?.titulo}</DialogTitle>
          {actual?.mensaje && <DialogDescription className="confirmar-texto">{actual.mensaje}</DialogDescription>}
        </DialogHeader>
        <DialogFooter className="mt-6 w-full flex-col-reverse gap-2 sm:flex-col">
          <Button size="lg" variant={peligro ? 'destructive' : 'default'} className="w-full" autoFocus onClick={() => responder(true)}>
            {actual?.aceptar ?? 'Aceptar'}
          </Button>
          <Button size="lg" variant="outline" className="w-full" onClick={() => responder(false)}>
            {actual?.rechazar ?? 'Volver'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function Avisos() {
  const [lista, setLista] = useState<Aviso[]>([])
  useEffect(() => {
    const f = (a: Aviso) => {
      setLista((l) => [...l, a])
      window.setTimeout(() => setLista((l) => l.filter((x) => x.id !== a.id)), a.tipo === 'error' ? 6000 : 3500)
    }
    avisos.add(f)
    return () => {
      avisos.delete(f)
    }
  }, [])
  return (
    <>
      <Confirmacion />
      <div className="avisos fixed left-1/2 top-0 flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2 p-3" aria-live="polite">
        {lista.map((a) => (
          <div
            key={a.id}
            role="alert"
            className={cn('aviso-item flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur', a.tipo === 'ok' ? 'border-success/30 bg-card text-foreground' : 'border-destructive/40 bg-card text-foreground')}
          >
            {a.tipo === 'ok' ? <CircleCheck className="size-5 shrink-0 text-success" /> : <CircleAlert className="size-5 shrink-0 text-destructive" />}
            <span>{a.texto}</span>
          </div>
        ))}
      </div>
    </>
  )
}

/* ------------------------------ ventana modal (Radix: foco, Escape y lectores de pantalla ya resueltos) ------------------------------ */
export function Modal({ titulo, onCerrar, children, pie }: { titulo: string; onCerrar: () => void; children: ReactNode; pie?: ReactNode }) {
  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-w-xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        <div>{children}</div>
        {pie && <DialogFooter>{pie}</DialogFooter>}
      </DialogContent>
    </Dialog>
  )
}

/** El color de la marca del negocio viene del servidor: al conocerlo, toda la interfaz lo usa. */
export function useMarca(config: Pick<Config, 'colorMarca'> | null) {
  const color = config?.colorMarca
  useEffect(() => {
    if (color) fijarMarca(color)
  }, [color])
}

/* ------------------------------ carga de datos ------------------------------ */
export function useCarga<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const ultima = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recargar = useCallback(async () => {
    const mia = ++ultima.current
    setCargando(true)
    try {
      const r = await fnRef.current()
      if (mia === ultima.current) {
        setDatos(r)
        setError('')
      }
    } catch (e) {
      if (mia === ultima.current) setError(mensajeError(e))
    } finally {
      if (mia === ultima.current) setCargando(false)
    }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void recargar() }, [recargar, ...deps])
  return { datos, error, cargando, recargar }
}

export function Estado({ cargando, error, onReintentar }: { cargando: boolean; error: string; onReintentar: () => void }) {
  if (error)
    return (
      <div className="card shadow-sm mb-4 p-4">
        <p className="text-destructive font-semibold">{error}</p>
        <button className="btn btn-outline-secondary" onClick={onReintentar}>Reintentar</button>
      </div>
    )
  if (cargando) return <p className="text-center text-muted-foreground py-6">Cargando…</p>
  return null
}
