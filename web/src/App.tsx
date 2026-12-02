import { useState, useSyncExternalStore } from 'react'
import { getSesion, setSesion, suscribirSesion } from './api'
import { Avisos } from './ui'
import Login from './views/Login'
import Ventas from './views/Ventas'
import Admin from './views/Admin'
import PaginaCarta from './carta/PaginaCarta'
import PaginaMesa from './carta/PaginaMesa'
import Plataforma from './views/Plataforma'
import CambiarClave from './views/CambiarClave'
import { puede } from './util'

export default function App() {
  const sesion = useSyncExternalStore(suscribirSesion, getSesion)
  const salir = () => setSesion(null)
  // quien administra también puede pasar a la pantalla de cobro y volver al panel
  const [enCaja, setEnCaja] = useState(false)

  // el cliente en su mesa: /mesa/<código secreto del QR>; tampoco pide iniciar sesión
  const mesa = /^\/mesa\/([^/]+)$/.exec(window.location.pathname.replace(/\/+$/, ''))
  if (mesa)
    return (
      <>
        <PaginaMesa token={mesa[1]} />
        <Avisos />
      </>
    )

  // administración de la plataforma (alta de negocios): /plataforma, con su propia clave
  if (window.location.pathname.replace(/\/+$/, '') === '/plataforma')
    return (
      <>
        <Plataforma />
        <Avisos />
      </>
    )

  // la carta de los clientes es pública: se abre con /carta/<código del negocio> y no pide iniciar sesión
  const carta = /^\/carta(?:\/([^/]+))?$/.exec(window.location.pathname.replace(/\/+$/, ''))
  if (carta)
    return (
      <>
        <PaginaCarta negocio={carta[1]} />
        <Avisos />
      </>
    )

  return (
    <>
      {!sesion ? <Login /> : sesion.debeCambiarClave ? <CambiarClave onSalir={salir} /> : puede(sesion, 'panel.admin') ? (
        enCaja ? <Ventas sesion={sesion} onSalir={salir} onVolver={() => setEnCaja(false)} /> : <Admin sesion={sesion} onSalir={salir} onCaja={() => setEnCaja(true)} />
      ) : <Ventas sesion={sesion} onSalir={salir} />}
      <Avisos />
    </>
  )
}
