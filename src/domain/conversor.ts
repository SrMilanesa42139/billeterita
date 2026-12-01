// Conversor de divisas con las cotizaciones de dolarapi.com (pesos por cada unidad de la otra moneda).
// Pasar de pesos a otra moneda usa el precio de VENTA (vos comprás); de otra moneda a pesos, el de COMPRA
// (te la compran). Entre dos monedas que no son pesos se pasa por pesos.

export interface Cotizacion {
  /** 'USD-blue', 'EUR-oficial'… */
  id: string;
  moneda: string;
  casa: string;
  nombre: string;
  compra: number | null;
  venta: number | null;
  fecha: string;
}

export const PESOS = 'ARS';

export interface Conversion {
  resultado: number;
  /** Explicación corta de qué precio se usó. */
  detalle: string[];
}

/** Convierte `monto` de `desde` a `hacia` (ids de cotización o 'ARS'). Devuelve null si falta un precio. */
export function convertir(monto: number, desde: string, hacia: string, lista: Cotizacion[]): Conversion | null {
  if (!Number.isFinite(monto)) return null;
  if (desde === hacia) return { resultado: monto, detalle: [] };
  const cot = (id: string) => lista.find((c) => c.id === id);
  const detalle: string[] = [];
  let pesos = monto;
  if (desde !== PESOS) {
    const c = cot(desde);
    if (!c?.compra) return null;
    pesos = monto * c.compra;
    detalle.push(`compra del ${c.nombre}`);
  }
  if (hacia === PESOS) return { resultado: pesos, detalle };
  const c = cot(hacia);
  if (!c?.venta) return null;
  detalle.push(`venta del ${c.nombre}`);
  return { resultado: pesos / c.venta, detalle };
}

const SIMBOLO: Record<string, string> = { ARS: '$', USD: 'US$', EUR: '€', BRL: 'R$', CLP: 'CLP', UYU: '$U' };

/** Formato de un importe en cualquier moneda: «US$ 1.234,56», «R$ 10,50», «$ 1.668,40». */
export function fmtDivisa(n: number, moneda: string, decimales = 2): string {
  const v = new Intl.NumberFormat('es-AR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(Math.abs(n));
  return `${n < 0 ? '−' : ''}${SIMBOLO[moneda] ?? moneda} ${v}`;
}

/** Precio de una cotización: 2 decimales, o 4 si es menor a 10 (p. ej. el peso chileno). */
export function fmtPrecio(n: number | null): string {
  if (n == null) return '—';
  return fmtDivisa(n, PESOS, n < 10 ? 4 : 2);
}
