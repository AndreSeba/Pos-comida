import { useMemo, useState } from 'react'
import { api } from '../api'
import type { Permiso, RolInfo, Sesion, Usuario } from '../types'
import { Estado, avisar, avisarError, useCarga } from '../ui'
import { puede } from '../util'
import { Paginador, usePaginas } from '../paginacion'

/** Personas (con su PIN y rol) y roles (qué permisos tiene cada uno). */
export default function Accesos({ sesion }: { sesion: Sesion }) {
  const verRoles = puede(sesion, 'roles.gestionar|usuarios.gestionar')
  const roles = useCarga(() => api.get<RolInfo[]>('/api/roles'))
  const permisos = useCarga(() => api.get<Permiso[]>('/api/roles/permisos'))
  const us = useCarga(() => api.get<Usuario[]>('/api/usuarios'))
  const [rolEnEdicion, setRolEnEdicion] = useState<RolInfo | 'nuevo' | null>(null)

  const recargarTodo = async () => {
    await Promise.all([roles.recargar(), us.recargar()])
  }

  if (rolEnEdicion && permisos.datos)
    return (
      <EditorRol
        rol={rolEnEdicion === 'nuevo' ? null : rolEnEdicion}
        permisos={permisos.datos}
        puedeEditar={puede(sesion, 'roles.gestionar')}
        onCerrar={() => setRolEnEdicion(null)}
        onGuardado={async () => {
          setRolEnEdicion(null)
          await recargarTodo()
        }}
      />
    )

  return (
    <>
      {puede(sesion, 'usuarios.gestionar') && roles.datos && <Personas sesion={sesion} roles={roles.datos} us={us.datos} usError={us.error} onCambio={recargarTodo} />}

      {verRoles && (
        <section className="card shadow-sm mb-4 p-4">
          <div className="flex justify-between items-center gap-2">
            <h3 className="text-lg font-semibold mb-0">Roles y permisos</h3>
            {puede(sesion, 'roles.gestionar') && <button className="btn btn-primary" onClick={() => setRolEnEdicion('nuevo')}>+ Nuevo rol</button>}
          </div>
          <p className="text-muted-foreground mt-2">Un rol es un grupo de permisos. Crea los que necesites (cajero, cocina, encargado…) y asígnalos a cada persona.</p>
          <Estado cargando={roles.cargando && !roles.datos} error={roles.error} onReintentar={roles.recargar} />
          <div className="list-group list-group-flush">
            {roles.datos?.map((r) => (
              <div key={r.id} className={'list-group-item flex justify-between items-center gap-4 px-0 bg-transparent' + (r.activo ? '' : ' opacity-50')}>
                <div>
                  <strong>{r.nombre}</strong>{' '}
                  {r.esSistema && <span className="badge bg-muted-foreground text-background">del sistema</span>}
                  <div className="text-muted-foreground text-sm">
                    {r.nombre === 'Administrador' ? 'Todos los permisos' : `${r.permisos.length} permiso(s)`} · {r.usuarios} persona(s){!r.activo && ' · desactivado'}
                  </div>
                  {r.descripcion && <div className="text-sm">{r.descripcion}</div>}
                </div>
                <button className="btn btn-sm btn-outline-secondary" onClick={() => setRolEnEdicion(r)}>{r.nombre === 'Administrador' || !puede(sesion, 'roles.gestionar') ? 'Ver' : 'Editar'}</button>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

/* ------------------------------ personas ------------------------------ */
function Personas({ sesion, roles, us, usError, onCambio }: { sesion: Sesion; roles: RolInfo[]; us: Usuario[] | null; usError: string; onCambio: () => Promise<void> }) {
  const activos = roles.filter((r) => r.activo)
  const pag = usePaginas(us ?? [])
  const [nombre, setNombre] = useState('')
  const [rolId, setRolId] = useState<number | ''>('')
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [desbloquear, setDesbloquear] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [activo, setActivo] = useState(true)
  const rolElegido = rolId === '' ? (activos.find((r) => r.nombre === 'Ventas') ?? activos[0])?.id : rolId

  const limpiar = () => {
    setNombre('')
    setRolId('')
    setUsuario('')
    setClave('')
    setDesbloquear(false)
    setActivo(true)
    setEditId(null)
  }

  const guardar = async () => {
    if (!nombre.trim() || !rolElegido) return
    try {
      const cuerpo = { nombre: nombre.trim(), rolId: rolElegido, nombreUsuario: usuario.trim() || null, clave: clave || null, activo, desbloquear }
      if (editId) await api.put(`/api/usuarios/${editId}`, cuerpo)
      else await api.post('/api/usuarios', cuerpo)
      avisar(editId ? 'Persona actualizada' : 'Persona creada')
      limpiar()
      await onCambio()
    } catch (e) {
      avisarError(e)
    }
  }

  const editar = (u: Usuario) => {
    setEditId(u.id)
    setNombre(u.nombre)
    setRolId(u.rolId)
    setActivo(u.activo)
    setUsuario(u.nombreUsuario)
    setClave('')
    setDesbloquear(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <section className="card shadow-sm mb-4 p-4">
        <h3 className="text-lg font-semibold">{editId ? 'Editar persona' : 'Agregar persona'}</h3>
        <p className="text-muted-foreground">Cada persona entra con su usuario y su contraseña (mínimo 8 caracteres); la primera vez elige una propia. Lo que puede hacer lo decide su rol.</p>
        <div className="grid grid-cols-12 gap-4 my-1">
          <label className="col-span-12"><span className="form-label text-sm font-semibold text-muted-foreground mb-1">Nombre</span><input className="form-control" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="María / Caja 2" /></label>
          <label className="col-span-12 sm:col-span-6 md:col-span-4"><span className="form-label text-sm font-semibold text-muted-foreground mb-1">Rol</span>
            <select className="form-select" value={rolElegido ?? ''} disabled={editId === sesion.usuarioId} onChange={(e) => setRolId(Number(e.target.value))}>
              {activos.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
            </select>
          </label>
          <label className="col-span-12 sm:col-span-6 md:col-span-4"><span className="form-label text-sm font-semibold text-muted-foreground mb-1">Usuario</span>
            <input className="form-control" value={usuario} onChange={(e) => setUsuario(e.target.value.toLowerCase())} autoCapitalize="none" placeholder="maria.perez" />
          </label>
          <label className="col-span-12 sm:col-span-6 md:col-span-4"><span className="form-label text-sm font-semibold text-muted-foreground mb-1">{editId ? 'Contraseña nueva (opcional)' : 'Contraseña inicial'}</span>
            <input className="form-control" type="text" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} placeholder="mínimo 8 caracteres" />
          </label>
        </div>
        {editId && (
          <div className="form-check my-4"><input className="form-check-input" type="checkbox" id="puede-entrar" checked={activo} disabled={editId === sesion.usuarioId} onChange={(e) => setActivo(e.target.checked)} /><label className="form-check-label" htmlFor="puede-entrar">Puede entrar</label></div>
        )}
        {editId && us?.find((x) => x.id === editId)?.bloqueado && (
          <div className="form-check my-4"><input className="form-check-input" type="checkbox" id="desbloquear" checked={desbloquear} onChange={(e) => setDesbloquear(e.target.checked)} /><label className="form-check-label" htmlFor="desbloquear">Desbloquear la cuenta (tuvo demasiados intentos fallidos)</label></div>
        )}
        <div className="flex items-center gap-2 mt-2">
          <button className="btn btn-primary" onClick={() => void guardar()} disabled={!nombre.trim() || usuario.trim().length < 3 || (!editId && clave.length < 8)}>
            {editId ? 'Guardar cambios' : 'Crear'}
          </button>
          {editId && <button className="btn btn-outline-secondary" onClick={limpiar}>Cancelar</button>}
        </div>
      </section>

      <section className="card shadow-sm mb-4 p-4">
        <h3 className="text-lg font-semibold">Personas con acceso</h3>
        <Estado cargando={!us && !usError} error={usError} onReintentar={onCambio} />
        <div className="list-group list-group-flush">
          {pag.visibles.map((u) => (
            <div key={u.id} className={'list-group-item flex justify-between items-center gap-4 px-0 bg-transparent' + (u.activo ? '' : ' opacity-50')}>
              <div>
                <strong>{u.nombre}</strong>{u.id === sesion.usuarioId && <small className="text-muted-foreground"> (tú)</small>}
                <div className="text-muted-foreground text-sm">{u.rol} · usuario <code>{u.nombreUsuario}</code>{!u.activo && ' · sin acceso'}{u.bloqueado && ' · bloqueado'}</div>
              </div>
              <button className="btn btn-sm btn-outline-secondary" onClick={() => editar(u)}>Editar</button>
            </div>
          ))}
        </div>
        <Paginador p={pag} />
      </section>
    </>
  )
}

/* ------------------------------ editor de rol ------------------------------ */
function EditorRol({
  rol, permisos, puedeEditar, onCerrar, onGuardado,
}: {
  rol: RolInfo | null
  permisos: Permiso[]
  puedeEditar: boolean
  onCerrar: () => void
  onGuardado: () => Promise<void>
}) {
  const esAdmin = rol?.nombre === 'Administrador'
  const soloLectura = esAdmin || !puedeEditar
  const [nombre, setNombre] = useState(rol?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(rol?.descripcion ?? '')
  const [activo, setActivo] = useState(rol?.activo ?? true)
  const [marcados, setMarcados] = useState<Set<string>>(new Set(esAdmin ? permisos.map((p) => p.codigo) : rol?.permisos ?? []))
  const [guardando, setGuardando] = useState(false)

  const grupos = useMemo(() => {
    const m = new Map<string, Permiso[]>()
    permisos.forEach((p) => m.set(p.grupo, [...(m.get(p.grupo) ?? []), p]))
    return [...m.entries()]
  }, [permisos])

  const alternar = (c: string) => {
    const n = new Set(marcados)
    if (n.has(c)) n.delete(c)
    else n.add(c)
    setMarcados(n)
  }
  const alternarGrupo = (lista: Permiso[]) => {
    const n = new Set(marcados)
    const todos = lista.every((p) => n.has(p.codigo))
    lista.forEach((p) => (todos ? n.delete(p.codigo) : n.add(p.codigo)))
    setMarcados(n)
  }

  const guardar = async () => {
    if (!nombre.trim() || guardando) return
    setGuardando(true)
    try {
      const cuerpo = { nombre: nombre.trim(), descripcion: descripcion.trim(), activo, permisos: [...marcados] }
      if (rol) await api.put(`/api/roles/${rol.id}`, cuerpo)
      else await api.post('/api/roles', cuerpo)
      avisar('Rol guardado')
      await onGuardado()
    } catch (e) {
      avisarError(e)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className="card shadow-sm mb-4 p-4">
      <div className="flex justify-between items-center gap-2">
        <h3 className="text-lg font-semibold mb-0">{rol ? (soloLectura ? `Rol ${rol.nombre}` : 'Editar rol') : 'Nuevo rol'}</h3>
        <button className="btn btn-sm btn-outline-secondary" onClick={onCerrar}>Volver</button>
      </div>
      {esAdmin && <div className="alert alert-info py-2 mt-4 mb-0">El Administrador siempre tiene todos los permisos y no se puede cambiar, para que nadie se quede sin acceso.</div>}
      {rol?.esSistema && !esAdmin && <div className="text-sm text-muted-foreground mt-2">Es un rol del sistema: puedes cambiar sus permisos, pero no su nombre.</div>}
      <div className="grid grid-cols-12 gap-4 my-1">
        <label className="col-span-12 md:col-span-5"><span className="form-label text-sm font-semibold text-muted-foreground mb-1">Nombre</span>
          <input className="form-control" value={nombre} maxLength={40} disabled={soloLectura || !!rol?.esSistema} onChange={(e) => setNombre(e.target.value)} placeholder="Cajero, Cocina…" />
        </label>
        <label className="col-span-12 md:col-span-7"><span className="form-label text-sm font-semibold text-muted-foreground mb-1">Descripción (opcional)</span>
          <input className="form-control" value={descripcion} maxLength={120} disabled={soloLectura} onChange={(e) => setDescripcion(e.target.value)} />
        </label>
      </div>

      <h4 className="text-base font-semibold mt-4">Permisos</h4>
      <div className="grid grid-cols-12 gap-4">
        {grupos.map(([grupo, lista]) => (
          <div key={grupo} className="col-span-12 md:col-span-6">
            <div className="border rounded-xl p-4 h-full">
              <div className="flex justify-between items-center mb-2">
                <strong>{grupo}</strong>
                {!soloLectura && <button type="button" className="btn btn-link btn-sm p-0" onClick={() => alternarGrupo(lista)}>{lista.every((p) => marcados.has(p.codigo)) ? 'Quitar todos' : 'Marcar todos'}</button>}
              </div>
              {lista.map((p) => (
                <div key={p.codigo} className="form-check">
                  <input className="form-check-input" type="checkbox" id={`perm-${p.codigo}`} checked={marcados.has(p.codigo)} disabled={soloLectura} onChange={() => alternar(p.codigo)} />
                  <label className="form-check-label" htmlFor={`perm-${p.codigo}`}>{p.nombre}</label>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {rol && !soloLectura && (
        <div className="form-check form-switch mt-4">
          <input className="form-check-input" type="checkbox" role="switch" id="rol-activo" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
          <label className="form-check-label" htmlFor="rol-activo">Rol activo (se puede asignar)</label>
        </div>
      )}
      {!soloLectura && (
        <>
          <p className="text-sm text-muted-foreground mt-4 mb-0">Si cambias los permisos, quienes ya tengan sesión abierta deberán volver a entrar.</p>
          <div className="flex items-center gap-2 mt-2">
            <button className="btn btn-primary" disabled={!nombre.trim() || guardando} onClick={() => void guardar()}>{guardando ? 'Guardando…' : 'Guardar rol'}</button>
            <button className="btn btn-outline-secondary" onClick={onCerrar}>Cancelar</button>
          </div>
        </>
      )}
    </section>
  )
}
