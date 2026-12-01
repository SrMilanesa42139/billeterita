// Descubierto en cuenta: algunas cuentas pueden quedar en negativo hasta un límite acordado con el banco.
// Una cuenta sin descubierto también puede quedar en negativo (la app avisa pero deja guardar).

import type { Cuenta } from './tipos';
import { fmtMonto } from './dinero';

export const tieneDescubierto = (c: Cuenta): boolean => (c.limite_descubierto ?? 0) > 0;

/** Estado de descubierto de una cuenta para un saldo dado (moneda de la cuenta). */
export function descubiertoDe(c: Cuenta, saldo: number) {
  const limite = tieneDescubierto(c) ? c.limite_descubierto! : null;
  const usado = saldo < 0 ? -saldo : 0;
  return {
    limiteDescubierto: limite,
    descubiertoUsado: usado,
    excedido: usado > 0 && (limite == null || usado > limite + 0.005),
  };
}

export interface AvisoSaldo {
  /** info = usa el descubierto dentro del límite · aviso = negativo sin descubierto · gasto = se pasa del límite. */
  tono: 'info' | 'aviso' | 'gasto';
  texto: string;
}

/** Aviso para mostrar en un formulario si la cuenta quedaría en negativo (no bloquea el guardado). */
export function avisoSaldo(c: Cuenta, saldoDespues: number): AvisoSaldo | null {
  if (saldoDespues >= 0) return null;
  const { limiteDescubierto: limite, descubiertoUsado: usado, excedido } = descubiertoDe(c, saldoDespues);
  const f = (n: number) => fmtMonto(n, c.moneda);
  if (limite == null) {
    return { tono: 'aviso', texto: `«${c.nombre}» quedaría en ${f(saldoDespues)} y no tiene descubierto. Revisá el monto o la cuenta (igual podés guardar).` };
  }
  if (excedido) {
    return { tono: 'gasto', texto: `Te pasás del descubierto: usarías ${f(usado)} y tu límite es ${f(limite)}.` };
  }
  return { tono: 'info', texto: `Usás ${f(usado)} de tu descubierto de ${f(limite)}.` };
}
