import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Button } from './components/ui/button'

/* Paginación en el cliente para listas largas. La página se ajusta sola si la lista se achica (filtros, borrados). */
export function usePaginas<T>(items: readonly T[], tam = 10) {
  const [pedida, setPagina] = useState(1)
  const total = Math.max(1, Math.ceil(items.length / tam))
  const pagina = Math.min(pedida, total)
  const visibles = items.slice((pagina - 1) * tam, pagina * tam)
  return { visibles, pagina, total, cantidad: items.length, tam, setPagina }
}

type Pag = { pagina: number; total: number; cantidad: number; tam: number; setPagina: (p: number) => void }

/** Controles «Anterior · 1 2 3 … · Siguiente». No se dibuja si todo cabe en una página. */
export function Paginador({ p }: { p: Pag }) {
  if (p.total <= 1) return null
  const desde = (p.pagina - 1) * p.tam + 1
  const hasta = Math.min(p.cantidad, p.pagina * p.tam)
  const nums = Array.from({ length: p.total }, (_, i) => i + 1).filter((n) => n === 1 || n === p.total || Math.abs(n - p.pagina) <= 1)
  const items: (number | 'g')[] = []
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) items.push('g')
    items.push(n)
  })
  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 pt-4" aria-label="Paginación">
      <small className="text-muted-foreground">{desde}–{hasta} de {p.cantidad}</small>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" onClick={() => p.setPagina(p.pagina - 1)} disabled={p.pagina === 1} aria-label="Página anterior">
          <ChevronLeft className="size-4" /> <span className="hidden sm:inline">Anterior</span>
        </Button>
        {items.map((n, i) =>
          n === 'g' ? (
            <span key={'g' + i} className="hidden px-1 text-muted-foreground sm:block">…</span>
          ) : (
            <Button
              key={n}
              size="sm"
              variant={n === p.pagina ? 'default' : 'outline'}
              className={n !== p.pagina && Math.abs(n - p.pagina) > 1 ? 'hidden sm:inline-flex' : ''}
              onClick={() => p.setPagina(n)}
              aria-current={n === p.pagina ? 'page' : undefined}
            >
              {n}
            </Button>
          ),
        )}
        <Button variant="outline" size="sm" onClick={() => p.setPagina(p.pagina + 1)} disabled={p.pagina === p.total} aria-label="Página siguiente">
          <span className="hidden sm:inline">Siguiente</span> <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  )
}
