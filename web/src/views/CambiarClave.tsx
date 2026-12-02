import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { api, getSesion, mensajeError, setSesion } from '../api'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { avisar } from '../ui'

/** Formulario para elegir una contraseña propia (mínimo 8 caracteres). Se usa en pantalla completa la primera vez y como ventana desde el menú. */
export function FormCambiarClave({ onListo, onSalir }: { onListo: () => void; onSalir?: () => void }) {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repite, setRepite] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const guardar = async () => {
    setError('')
    if (nueva.length < 8) return setError('La contraseña nueva debe tener al menos 8 caracteres.')
    if (nueva !== repite) return setError('Las dos contraseñas nuevas no coinciden.')
    setEnviando(true)
    try {
      await api.post('/api/auth/cambiar-clave', { actualClave: actual, nuevaClave: nueva })
      const s = getSesion()
      if (s) setSesion({ ...s, debeCambiarClave: false })
      avisar('Contraseña cambiada')
      onListo()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className="grid gap-3 text-left" onSubmit={(e) => { e.preventDefault(); void guardar() }}>
      <div className="grid gap-1.5">
        <Label htmlFor="cc-a">Contraseña actual</Label>
        <Input id="cc-a" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cc-n">Contraseña nueva (mínimo 8 caracteres)</Label>
        <Input id="cc-n" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cc-r">Repite la contraseña nueva</Label>
        <Input id="cc-r" type="password" autoComplete="new-password" value={repite} onChange={(e) => setRepite(e.target.value)} />
      </div>
      {error && <p className="mb-0 text-sm font-semibold text-destructive">{error}</p>}
      <Button size="lg" type="submit" disabled={enviando || !actual || !nueva || !repite}>Guardar contraseña</Button>
      {onSalir && <Button variant="ghost" type="button" className="text-muted-foreground" onClick={onSalir}>Salir</Button>}
    </form>
  )
}

/** Pantalla completa: la primera vez que entra alguien con una contraseña que le puso otra persona, tiene que elegir la suya. */
export default function CambiarClave({ onSalir }: { onSalir: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <Card className="w-full max-w-[400px] gap-4 rounded-2xl p-7 shadow-xl">
        <div className="text-center">
          <KeyRound className="mx-auto mb-2 size-10 text-primary" />
          <h1 className="mb-1 text-2xl">Elige tu contraseña</h1>
          <p className="mb-0 text-sm text-muted-foreground">La que tenías la puso otra persona. Elige una que solo tú conozcas.</p>
        </div>
        <FormCambiarClave onListo={() => undefined} onSalir={onSalir} />
      </Card>
    </main>
  )
}
