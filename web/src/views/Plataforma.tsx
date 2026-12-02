import { Copy, Plus, Power, Store } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ApiError, mensajeError } from '../api'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { avisar, avisarError, confirmar } from '../ui'

interface NegocioFila {
  id: number
  codigo: string
  nombre: string
  activo: boolean
  creado: string
  usuarios: number
}

const CLAVE = 'pos-plataforma'
const BASE: string = import.meta.env.VITE_API_URL ?? ''

async function llamar<T>(clave: string, metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { 'X-Plataforma-Clave': clave, ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  })
  if (!r.ok) {
    let msg = r.status === 404 ? 'La administración de la plataforma no está activada en este servidor.' : r.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Ocurrió un error'
    try {
      const p = (await r.json()) as { detail?: string; title?: string }
      msg = p.detail ?? p.title ?? msg
    } catch {
      /* sin cuerpo */
    }
    throw new ApiError(r.status, msg)
  }
  return (await r.json()) as T
}

/** Alta y suspensión de negocios. Se abre en /plataforma y pide la clave de la plataforma (no la contraseña de ningún negocio). */
export default function Plataforma() {
  const [clave, setClave] = useState(() => {
    try {
      return sessionStorage.getItem(CLAVE) ?? ''
    } catch {
      return ''
    }
  })
  const [escrita, setEscrita] = useState('')
  const [negocios, setNegocios] = useState<NegocioFila[] | null>(null)
  const [error, setError] = useState('')
  const [nombre, setNombre] = useState('')
  const [codigo, setCodigo] = useState('')
  const [adminNombre, setAdminNombre] = useState('Admin')
  const [adminUsuario, setAdminUsuario] = useState('')
  const [claveInicial, setClaveInicial] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    if (!clave) return
    try {
      setNegocios(await llamar<NegocioFila[]>(clave, 'GET', '/api/plataforma/negocios'))
      setError('')
    } catch (e) {
      setNegocios(null)
      setError(mensajeError(e))
      if (e instanceof ApiError && e.status === 401) salir()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave])

  useEffect(() => {
    void cargar()
  }, [cargar])

  function salir() {
    try {
      sessionStorage.removeItem(CLAVE)
    } catch {
      /* modo privado */
    }
    setClave('')
    setNegocios(null)
  }

  const entrar = () => {
    try {
      sessionStorage.setItem(CLAVE, escrita)
    } catch {
      /* modo privado */
    }
    setClave(escrita)
  }

  const crear = async () => {
    setGuardando(true)
    try {
      const n = await llamar<NegocioFila>(clave, 'POST', '/api/plataforma/negocios', { nombre, codigo: codigo || null, adminNombre, adminUsuario, adminClave: claveInicial })
      avisar(`Negocio creado. Código para entrar: ${n.codigo}`)
      setNombre('')
      setCodigo('')
      setAdminUsuario('')
      setClaveInicial('')
      await cargar()
    } catch (e) {
      avisarError(e)
    } finally {
      setGuardando(false)
    }
  }

  const cambiarActivo = async (n: NegocioFila) => {
    if (n.activo && !(await confirmar({ titulo: `¿Suspender ${n.nombre}?`, mensaje: 'Nadie de ese negocio podrá entrar y su carta y sus mesas dejarán de funcionar. Sus datos no se borran.', aceptar: 'Suspender', tono: 'peligro' }))) return
    try {
      await llamar<NegocioFila>(clave, 'PUT', `/api/plataforma/negocios/${n.id}/activo`, { activo: !n.activo })
      await cargar()
    } catch (e) {
      avisarError(e)
    }
  }

  const enlaceEntrada = () => window.location.origin

  if (!clave)
    return (
      <main className="grid min-h-screen place-items-center p-4">
        <Card className="w-full max-w-[380px] gap-4 rounded-2xl p-7 text-center shadow-xl">
          <Store className="mx-auto size-10 text-primary" />
          <h1 className="text-2xl">Plataforma</h1>
          <p className="mb-0 text-sm text-muted-foreground">Escribe la clave de la plataforma para administrar los negocios.</p>
          {error && <p className="mb-0 text-sm font-semibold text-destructive">{error}</p>}
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (escrita) entrar() }}>
            <Input type="password" autoFocus value={escrita} onChange={(e) => setEscrita(e.target.value)} placeholder="Clave" aria-label="Clave de la plataforma" />
            <Button size="lg" type="submit" disabled={!escrita}>Entrar</Button>
          </form>
        </Card>
      </main>
    )

  return (
    <main className="mx-auto grid max-w-3xl gap-6 p-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="mb-0 flex items-center gap-2 text-2xl"><Store className="size-6 text-primary" /> Negocios</h1>
        <Button variant="ghost" onClick={salir}>Salir</Button>
      </div>
      {error && <p className="mb-0 text-sm font-semibold text-destructive">{error}</p>}

      <Card className="gap-4 p-5">
        <h2 className="mb-0 text-lg">Nuevo negocio</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="pn">Nombre del negocio</Label>
            <Input id="pn" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Super Chef" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pc">Código (opcional)</Label>
            <Input id="pc" value={codigo} onChange={(e) => setCodigo(e.target.value.toLowerCase())} placeholder="super-chef" autoCapitalize="none" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pa">Nombre del administrador</Label>
            <Input id="pa" value={adminNombre} onChange={(e) => setAdminNombre(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pu">Usuario del administrador</Label>
            <Input id="pu" value={adminUsuario} onChange={(e) => setAdminUsuario(e.target.value.toLowerCase())} placeholder="admin.superchef" autoCapitalize="none" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pp">Contraseña inicial (mínimo 8; la cambiará al entrar)</Label>
            <Input id="pp" type="text" value={claveInicial} onChange={(e) => setClaveInicial(e.target.value)} autoComplete="off" />
          </div>
        </div>
        <div>
          <Button onClick={() => void crear()} disabled={guardando || !nombre.trim() || adminUsuario.length < 3 || claveInicial.length < 8}><Plus className="size-4" /> Crear negocio</Button>
        </div>
      </Card>

      <div className="grid gap-3">
        {negocios?.map((n) => (
          <Card key={n.id} className="flex-row items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="font-semibold">{n.nombre} {!n.activo && <span className="text-sm font-normal text-destructive">(suspendido)</span>}</div>
              <div className="text-sm text-muted-foreground">Código: <code>{n.codigo}</code> · {n.usuarios} persona(s) activa(s)</div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard?.writeText(enlaceEntrada()); avisar('Enlace de entrada copiado') }}>
                <Copy className="size-4" /> Enlace
              </Button>
              <Button variant="outline" size="sm" onClick={() => void cambiarActivo(n)}>
                <Power className="size-4" /> {n.activo ? 'Suspender' : 'Activar'}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </main>
  )
}
