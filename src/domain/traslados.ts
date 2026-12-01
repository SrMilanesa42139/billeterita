import type { Contexto } from './contexto';
import type { Cuenta, Moneda, Traslado } from './tipos';
import { mes } from './fechas';
import { r2 } from './dinero';

export type ClaseTraslado = 'pago_tarjeta' | 'pasaste_a_ahorro' | 'sacaste_de_ahorro' | 'entre_cuentas';

export const NOMBRE_CLASE: Record<ClaseTraslado, string> = {
  pago_tarjeta: 'Pago de tarjeta',
  pasaste_a_ahorro: 'Pasaste a ahorro',
  sacaste_de_ahorro: 'Sacaste de ahorro',
  entre_cuentas: 'Entre cuentas',
};

export interface InfoTraslado {
  valido: boolean;
  clase: ClaseTraslado;
  monedaDesde: Moneda;
  /** Una tarjeta se considera en pesos. */
  monedaHacia: Moneda;
  sale: number;
  /** entra efectivo (cargado o calculado con el dólar del mes). */
  entra: number;
  valorPesos: number;
  /** +valor (pasaste a ahorro), −valor (sacaste), 0 en los demás. */
  ahorroNeto: number;
}

export function claseTraslado(desde: Cuenta | undefined, hacia: Cuenta | undefined | null, haciaTarjeta: boolean): ClaseTraslado {
  if (haciaTarjeta) return 'pago_tarjeta';
  if (desde?.tipo === 'dia_a_dia' && hacia?.tipo === 'ahorro') return 'pasaste_a_ahorro';
  if (desde?.tipo === 'ahorro' && hacia?.tipo === 'dia_a_dia') return 'sacaste_de_ahorro';
  return 'entre_cuentas';
}

/** «entra» sugerido cuando no se cargó: igual si coinciden las monedas; si no, con el dólar. */
export function entraSugerido(sale: number, desde: Moneda, hacia: Moneda, dolar: number): number {
  if (desde === hacia) return sale;
  if (!dolar) return 0;
  return desde === 'ARS' ? r2(sale / dolar) : r2(sale * dolar);
}

/** R4 · Traslado. */
export function infoTraslado(t: Traslado, ctx: Contexto): InfoTraslado {
  const desde = ctx.cuenta.get(t.desde_cuenta_id);
  const haciaCta = t.hacia_cuenta_id ? ctx.cuenta.get(t.hacia_cuenta_id) : undefined;
  const haciaTarj = t.hacia_tarjeta_id ? ctx.tarjeta.get(t.hacia_tarjeta_id) : undefined;
  const monedaDesde: Moneda = desde?.moneda === 'USD' ? 'USD' : 'ARS';
  const monedaHacia: Moneda = haciaCta?.moneda === 'USD' ? 'USD' : 'ARS';
  const clase = claseTraslado(desde, haciaCta, !!t.hacia_tarjeta_id);
  const valido =
    !!desde &&
    (!!haciaCta !== !!haciaTarj) &&
    t.desde_cuenta_id !== t.hacia_cuenta_id &&
    t.sale > 0;
  if (!valido) {
    return { valido, clase, monedaDesde, monedaHacia, sale: 0, entra: 0, valorPesos: 0, ahorroNeto: 0 };
  }
  const dolar = ctx.dolar(mes(t.fecha));
  const entra = t.entra != null && t.entra > 0 ? t.entra : entraSugerido(t.sale, monedaDesde, monedaHacia, dolar);
  const valorPesos = monedaDesde === 'ARS' ? t.sale : monedaHacia === 'ARS' ? entra : r2(t.sale * dolar);
  const ahorroNeto = clase === 'pasaste_a_ahorro' ? valorPesos : clase === 'sacaste_de_ahorro' ? -valorPesos : 0;
  return { valido, clase, monedaDesde, monedaHacia, sale: t.sale, entra, valorPesos, ahorroNeto };
}
