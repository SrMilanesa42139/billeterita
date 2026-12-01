import type { Contexto } from './contexto';
import type { Movimiento, Moneda, TipoCategoria } from './tipos';
import { mes } from './fechas';
import { r2 } from './dinero';

export interface InfoMovimiento {
  valido: boolean;
  tipo: TipoCategoria | null;
  moneda: Moneda;
  /** Monto en pesos (USD × dólar del mes de la fecha). */
  enPesos: number;
  /** +monto (ingreso) o −monto (gasto), en la moneda de la cuenta. */
  efecto: number;
}

/** R2 · Movimiento. */
export function infoMovimiento(m: Movimiento, ctx: Contexto): InfoMovimiento {
  const cat = ctx.categoria.get(m.categoria_id);
  const cta = ctx.cuenta.get(m.cuenta_id);
  const moneda: Moneda = cta?.moneda === 'USD' ? 'USD' : 'ARS';
  if (!cat || !cta || !(m.monto > 0)) {
    return { valido: false, tipo: cat?.tipo ?? null, moneda, enPesos: 0, efecto: 0 };
  }
  const enPesos = moneda === 'USD' ? r2(m.monto * ctx.dolar(mes(m.fecha))) : m.monto;
  return {
    valido: true,
    tipo: cat.tipo,
    moneda,
    enPesos,
    efecto: cat.tipo === 'ingreso' ? m.monto : -m.monto,
  };
}
