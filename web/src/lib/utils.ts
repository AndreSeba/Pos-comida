import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Une clases de Tailwind resolviendo los choques (la última gana). */
export function cn(...entradas: ClassValue[]) {
  return twMerge(clsx(entradas))
}
