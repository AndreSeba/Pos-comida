import { useState } from 'react'
import { num } from './util'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'inputMode'> & {
  valor: number
  onValor: (n: number) => void
}

/** Campo de número que deja escribir decimales ("3.", "0,5", "2.50"): guarda lo que se tipea y solo avisa el número. */
export function InputNumero({ valor, onValor, ...resto }: Props) {
  const [texto, setTexto] = useState<string | null>(null)
  // Mientras el usuario escribe se muestra su texto; si el valor cambia desde afuera, se muestra ese valor.
  const mostrado = texto !== null && num(texto) === valor ? texto : valor ? String(valor) : ''
  return (
    <input
      {...resto}
      inputMode="decimal"
      value={mostrado}
      onChange={(e) => {
        const t = e.target.value
        if (!/^\d*[.,]?\d*$/.test(t)) return
        setTexto(t)
        onValor(num(t))
      }}
      onBlur={(e) => { setTexto(null); resto.onBlur?.(e) }}
    />
  )
}
