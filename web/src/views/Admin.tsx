import {
  BookOpen, Calculator, ChartNoAxesColumnIncreasing, ChartColumn, KeyRound, Leaf, LogOut, Menu, PanelLeftClose, QrCode, Receipt, ScrollText, Settings, ShieldCheck, ShoppingBasket, UtensilsCrossed, Wallet, Users, X,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { api } from '../api'
import { Button } from '../components/ui/button'
import { cn } from '../lib/utils'
import type { Config, Ingrediente, Producto, Sesion } from '../types'
import { Estado, Modal, useCarga, useMarca } from '../ui'
import { FormCambiarClave } from './CambiarClave'
import { BotonModo, LogoNegocio } from '../Personalizar'
import Resumen from './Resumen'
import Unidades from './Unidades'
import Productos from './Productos'
import Ingredientes from './Ingredientes'
import Gastos from './Gastos'
import Historial from './Historial'
import Ajustes from './Ajustes'
import Inventario from './Inventario'
import Accesos from './Accesos'
import Auditoria from './Auditoria'
import { puede } from '../util'
import CartaAdmin from './Carta'
import Mesas from './Mesas'

/** cada pestaña se muestra si la persona tiene alguno de estos permisos; las pestañas se agrupan en secciones como en Gymkhana */
const TABS: { id: string; label: string; icono: LucideIcon; permiso: string; grupo: string }[] = [
  { id: 'resumen', label: 'Resumen', icono: ChartColumn, permiso: 'reportes.ver', grupo: 'Negocio' },
  { id: 'unidades', label: 'Unidades vendidas', icono: ChartNoAxesColumnIncreasing, permiso: 'reportes.ver', grupo: 'Negocio' },
  { id: 'ventas', label: 'Ventas', icono: Receipt, permiso: 'ventas.ver', grupo: 'Negocio' },
  { id: 'gastos', label: 'Gastos', icono: Wallet, permiso: 'gastos.gestionar', grupo: 'Negocio' },
  { id: 'productos', label: 'Productos', icono: UtensilsCrossed, permiso: 'productos.ver', grupo: 'Menú' },
  { id: 'carta', label: 'Carta', icono: BookOpen, permiso: 'productos.editar', grupo: 'Menú' },
  { id: 'mesas', label: 'Mesas', icono: QrCode, permiso: 'mesas.gestionar', grupo: 'Menú' },
  { id: 'ingredientes', label: 'Ingredientes', icono: Leaf, permiso: 'ingredientes.gestionar', grupo: 'Inventario' },
  { id: 'inventario', label: 'Inventario', icono: ShoppingBasket, permiso: 'inventario.ver', grupo: 'Inventario' },
  { id: 'accesos', label: 'Accesos', icono: Users, permiso: 'usuarios.gestionar|roles.gestionar', grupo: 'Administración' },
  { id: 'auditoria', label: 'Auditoría', icono: ScrollText, permiso: 'auditoria.ver', grupo: 'Administración' },
  { id: 'ajustes', label: 'Ajustes', icono: Settings, permiso: 'config.editar', grupo: 'Administración' },
]

type Tab = string

/** datos compartidos por varias pestañas del administrador */
export interface Catalogo {
  config: Config
  ingredientes: Ingrediente[]
  productos: Producto[]
  recargar: () => Promise<void>
}

export default function Admin({ sesion, onSalir, onCaja }: { sesion: Sesion; onSalir: () => void; onCaja: () => void }) {
  const tabs = TABS.filter((t) => puede(sesion, t.permiso))
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? 'ajustes')
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [cambiandoClave, setCambiandoClave] = useState(false)
  const config = useCarga(() => api.get<Config>('/api/config'))
  // solo se piden los datos que el rol puede ver; el resto queda vacío
  const veIngs = puede(sesion, 'ingredientes.gestionar|inventario.ver|productos.ver')
  const veProds = puede(sesion, 'productos.ver')
  const ings = useCarga(() => (veIngs ? api.get<Ingrediente[]>('/api/ingredientes') : Promise.resolve([] as Ingrediente[])))
  const prods = useCarga(() => (veProds ? api.get<Producto[]>('/api/productos') : Promise.resolve([] as Producto[])))

  useMarca(config.datos)
  const listo = config.datos && ings.datos && prods.datos
  const catalogo: Catalogo | null = listo
    ? {
        config: config.datos!,
        ingredientes: ings.datos!,
        productos: prods.datos!,
        recargar: async () => {
          await Promise.all([config.recargar(), ings.recargar(), prods.recargar()])
        },
      }
    : null

  // al cambiar de sección en el celular, el menú se cierra y la página vuelve arriba
  const elegir = (id: Tab) => {
    setTab(id)
    setMenuAbierto(false)
    window.scrollTo({ top: 0 })
  }

  const actual = tabs.find((t) => t.id === tab)
  const grupos = [...new Set(tabs.map((t) => t.grupo))]
  const nombre = config.datos?.negocio ?? ''

  return (
    <div className="flex min-h-screen">
      {menuAbierto && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setMenuAbierto(false)} aria-hidden />}

      {/* barra lateral */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-sidebar transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0',
          menuAbierto ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-3 border-b px-4 py-4">
          {config.datos?.logo ? <LogoNegocio logo={config.datos.logo} tam={36} /> : <LogoNegocio tam={36} />}
          <div className="min-w-0 flex-1">
            <p className="mb-0 truncate text-sm font-semibold leading-tight">{nombre || 'Punto de venta'}</p>
            <p className="mb-0 text-xs text-muted-foreground">Panel de administración</p>
          </div>
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMenuAbierto(false)} aria-label="Cerrar menú">
            <X className="size-4" />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {puede(sesion, 'ventas.cobrar|pedidos.tomar|pedidos.cobrar') && (
            <Button className="mb-4 w-full justify-start gap-3" onClick={onCaja}>
              <Calculator className="size-[18px]" /> Caja · Cobrar
            </Button>
          )}
          {grupos.map((g) => (
            <div key={g} className="mb-4">
              <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g}</p>
              {tabs
                .filter((t) => t.grupo === g)
                .map((t) => {
                  const Ico = t.icono
                  const activa = t.id === tab
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => elegir(t.id)}
                      aria-current={activa ? 'page' : undefined}
                      className={cn(
                        'mb-0.5 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
                        activa ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )}
                    >
                      <Ico className="size-[18px] shrink-0" />
                      {t.label}
                    </button>
                  )
                })}
            </div>
          ))}
        </nav>

        <div className="border-t p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">{sesion.nombre.slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0 flex-1">
              <p className="mb-0 truncate text-sm font-medium leading-tight">{sesion.nombre}</p>
              <p className="mb-0 flex items-center gap-1 text-xs text-muted-foreground"><ShieldCheck className="size-3" /> {sesion.rol}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* contenido */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/85 px-4 py-3 backdrop-blur md:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMenuAbierto(true)} aria-label="Abrir menú">
            <Menu className="size-5" />
          </Button>
          <PanelLeftClose className="hidden size-4 text-muted-foreground md:block" aria-hidden />
          <div className="min-w-0 flex-1">
            <h1 className="mb-0 truncate text-base font-semibold leading-tight">{actual?.label ?? 'Panel'}</h1>
            <p className="mb-0 truncate text-xs text-muted-foreground">Hola, {sesion.nombre}</p>
          </div>
          <BotonModo />
          <Button variant="outline" size="sm" onClick={() => setCambiandoClave(true)} aria-label="Cambiar mi contraseña">
            <KeyRound className="size-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={onSalir}>
            <LogOut className="size-4" /> <span className="hidden sm:inline">Salir</span>
          </Button>
        </header>
        {cambiandoClave && <Modal titulo="Cambiar mi contraseña" onCerrar={() => setCambiandoClave(false)}><FormCambiarClave onListo={() => setCambiandoClave(false)} /></Modal>}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-12 md:px-6">
          {!catalogo && (
            <Estado
              cargando={config.cargando || ings.cargando || prods.cargando}
              error={config.error || ings.error || prods.error}
              onReintentar={() => { void config.recargar(); void ings.recargar(); void prods.recargar() }}
            />
          )}
          {catalogo && tab === 'resumen' && <Resumen moneda={catalogo.config.moneda} />}
          {catalogo && tab === 'unidades' && <Unidades menu={catalogo.productos} />}
          {catalogo && tab === 'productos' && <Productos cat={catalogo} />}
          {catalogo && tab === 'carta' && <CartaAdmin cat={catalogo} />}
          {catalogo && tab === 'mesas' && <Mesas cat={catalogo} />}
          {catalogo && tab === 'ingredientes' && <Ingredientes cat={catalogo} />}
          {catalogo && tab === 'inventario' && <Inventario cat={catalogo} sesion={sesion} />}
          {catalogo && tab === 'accesos' && <Accesos sesion={sesion} />}
          {catalogo && tab === 'auditoria' && <Auditoria />}
          {catalogo && tab === 'gastos' && <Gastos moneda={catalogo.config.moneda} />}
          {catalogo && tab === 'ventas' && <Historial moneda={catalogo.config.moneda} />}
          {catalogo && tab === 'ajustes' && <Ajustes cat={catalogo} />}
        </main>
      </div>
    </div>
  )
}
