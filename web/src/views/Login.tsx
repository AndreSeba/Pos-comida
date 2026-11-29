import { ArrowLeft, Delete, Check, ShieldCheck, Receipt } from 'lucide-react'
import { useState } from 'react'
import { api, mensajeError, setSesion } from '../api'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { cn } from '../lib/utils'
import type { ConfigPublica, Rol, Sesion, UsuarioPublico } from '../types'
import { Estado, useCarga, useMarca } from '../ui'
import { LogoNegocio } from '../Personalizar'

interface LoginResp {
  token: string
  usuarioId: number
  nombre: string
  rol: Rol
  permisos: string[]
  expira: string
}

export default function Login() {
  const usuarios = useCarga(() => api.get<UsuarioPublico[]>('/api/auth/usuarios'))
  const config = useCarga(() => api.get<ConfigPublica>('/api/config/publica'))
  useMarca(config.datos)
  const [elegido, setElegido] = useState<UsuarioPublico | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const entrar = async () => {
    if (!elegido || pin.length < 4 || enviando) return
    setEnviando(true)
    try {
      const r = await api.post<LoginResp>('/api/auth/login', { usuarioId: elegido.id, pin })
      const s: Sesion = { token: r.token, usuarioId: r.usuarioId, nombre: r.nombre, rol: r.rol, permisos: r.permisos, expira: r.expira }
      setSesion(s)
    } catch (e) {
      setError(mensajeError(e))
      setPin('')
    } finally {
      setEnviando(false)
    }
  }

  const tecla = (t: string) => {
    setError('')
    if (t === 'borrar') setPin((p) => p.slice(0, -1))
    else if (pin.length < 12) setPin((p) => p + t)
  }

  const admins = usuarios.datos?.filter((u) => u.admin) ?? []
  const vendedores = usuarios.datos?.filter((u) => !u.admin) ?? []

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-4">
      {/* fondo con el color de la marca, como la pantalla de acceso de Gymkhana */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_50%_-10%,color-mix(in_srgb,var(--primary)_22%,transparent),transparent)]" />
      <Card className="w-full max-w-[400px] gap-0 rounded-2xl p-7 text-center shadow-xl">
        <LogoNegocio logo={config.datos?.logo} />
        <h1 className="mb-1 mt-2 text-2xl">{config.datos?.negocio ?? 'Punto de venta'}</h1>
        <p className="mb-5 text-sm text-muted-foreground">{elegido ? 'Escribe tu PIN para entrar' : 'Inicia sesión para continuar'}</p>

        {!elegido && (
          <div className="grid gap-3">
            <Estado cargando={usuarios.cargando} error={usuarios.error} onReintentar={usuarios.recargar} />
            {vendedores.length > 0 && <p className="mb-0 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">¿Quién eres?</p>}
            {vendedores.map((u) => (
              <Button key={u.id} size="lg" className="w-full justify-start" onClick={() => setElegido(u)}>
                <Receipt className="size-4" /> {u.nombre}
              </Button>
            ))}
            {admins.length > 0 && <p className="mb-0 mt-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Administración</p>}
            {admins.map((u) => (
              <Button key={u.id} size="lg" variant="outline" className="w-full justify-start" onClick={() => setElegido(u)}>
                <ShieldCheck className="size-4" /> {u.nombre}
              </Button>
            ))}
          </div>
        )}

        {elegido && (
          <div className="grid gap-4">
            <p className="mb-0 text-sm text-muted-foreground">Hola, <strong className="text-foreground">{elegido.nombre}</strong></p>
            <div className="flex justify-center gap-2 pin-puntos" aria-label={`${pin.length} dígitos escritos`}>
              {Array.from({ length: Math.max(4, pin.length) }, (_, i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}
            </div>
            {error && <p className="mb-0 text-sm font-semibold text-destructive">{error}</p>}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'borrar', '0', 'ok'].map((t) => (
                <Button
                  key={t}
                  variant={t === 'ok' ? 'default' : 'outline'}
                  className={cn('h-[62px] rounded-2xl text-2xl font-bold', t === 'ok' && 'shadow-md')}
                  aria-label={t === 'borrar' ? 'Borrar' : t === 'ok' ? 'Entrar' : undefined}
                  disabled={t === 'ok' && (pin.length < 4 || enviando)}
                  onClick={() => (t === 'ok' ? void entrar() : tecla(t))}
                >
                  {t === 'borrar' ? <Delete className="!size-6" /> : t === 'ok' ? <Check className="!size-7" /> : t}
                </Button>
              ))}
            </div>
            <Button variant="ghost" className="text-muted-foreground" onClick={() => { setElegido(null); setPin(''); setError('') }}>
              <ArrowLeft className="size-4" /> Cambiar de usuario
            </Button>
          </div>
        )}
      </Card>
    </main>
  )
}
