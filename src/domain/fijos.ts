import type { Fijo, Frecuencia, Mes } from './tipos';
import { mes, mesesEntre, sumarMeses } from './fechas';

export const PERIODO: Record<Frecuencia, number> = {
  mensual: 1,
  cada_2: 2,
  cada_3: 3,
  cada_6: 6,
  anual: 12,
  una_vez: 0,
};

export const NOMBRE_FRECUENCIA: Record<Frecuencia, string> = {
  mensual: 'Todos los meses',
  cada_2: 'Cada 2 meses',
  cada_3: 'Cada 3 meses',
  cada_6: 'Cada 6 meses',
  anual: 'Una vez por año',
  una_vez: 'Una sola vez',
};

/** Inicio = primer_mes o, si está vacío, mes actual + 1. */
export function inicioFijo(f: Fijo, mesActual: Mes): Mes {
  return f.primer_mes ? mes(f.primer_mes) : sumarMeses(mesActual, 1);
}

/** R9 · ¿El fijo cae en el mes M? */
export function caeEn(f: Fijo, m: Mes, mesActual: Mes): boolean {
  const inicio = inicioFijo(f, mesActual);
  if (m < inicio) return false;
  if (f.frecuencia === 'una_vez') return m === inicio;
  const p = PERIODO[f.frecuencia] || 1;
  return mesesEntre(inicio, m) % p === 0;
}

/** R9 · Valor del fijo en M (en pesos). */
export function valorFijo(f: Fijo, m: Mes, mesActual: Mes, dolar: (m: Mes) => number): number {
  if (!caeEn(f, m, mesActual)) return 0;
  return f.moneda === 'USD' ? f.monto * dolar(m) : f.monto;
}
