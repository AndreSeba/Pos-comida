import { LogIn } from 'lucide-react'
import { useState } from 'react'
import { api, mensajeError, setSesion } from '../api'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import type { Rol, Sesion } from '../types'
import { LogoNegocio } from '../Personalizar'

interface LoginResp {
  token: string
  usuarioId: number
  nombre: string
  rol: Rol
  permisos: string[]
  expira: string
  negocio: string
  debeCambiarClave: boolean
}

/** Cada persona pertenece a un solo negocio: con su usuario y contraseña basta, no se pide ningún código ni se muestra quién más trabaja ahí. */
export default function Login() {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const entrar = async () => {
    if (!usuario.trim() || !clave || enviando) return
    setEnviando(true)
    setError('')
    try {
      const r = await api.post<LoginResp>('/api/auth/login', { usuario: usuario.trim(), clave })
      const s: Sesion = { token: r.token, usuarioId: r.usuarioId, nombre: r.nombre, rol: r.rol, permisos: r.permisos, expira: r.expira, negocio: r.negocio, debeCambiarClave: r.debeCambiarClave }
      setSesion(s)
    } catch (e) {
      setError(mensajeError(e))
      setClave('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden p-4">
      {/* fondo con el color de la marca, como la pantalla de acceso de Gymkhana */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_50%_-10%,color-mix(in_srgb,var(--primary)_22%,transparent),transparent)]" />
      <Card className="w-full max-w-[400px] gap-0 rounded-2xl p-7 text-center shadow-xl">
        <LogoNegocio logo={null} />
        <h1 className="mb-1 mt-2 text-2xl">Punto de venta</h1>
        <p className="mb-5 text-sm text-muted-foreground">Inicia sesión para continuar</p>
        <form className="grid gap-4 text-left" onSubmit={(e) => { e.preventDefault(); void entrar() }}>
          <div className="grid gap-1.5">
            <Label htmlFor="lg-u">Usuario</Label>
            <Input id="lg-u" autoFocus autoComplete="username" autoCapitalize="none" autoCorrect="off" value={usuario} onChange={(e) => { setUsuario(e.target.value); setError('') }} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="lg-c">Contraseña</Label>
            <Input id="lg-c" type="password" autoComplete="current-password" value={clave} onChange={(e) => { setClave(e.target.value); setError('') }} />
          </div>
          {error && <p className="mb-0 text-center text-sm font-semibold text-destructive">{error}</p>}
          <Button size="lg" type="submit" disabled={!usuario.trim() || !clave || enviando}>
            <LogIn className="size-4" /> Entrar
          </Button>
        </form>
      </Card>
    </main>
  )
}
