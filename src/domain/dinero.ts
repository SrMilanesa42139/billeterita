import type { Fecha, Mes, Moneda } from './tipos';
import { partes } from './fechas';

// R13 · Dinero: se guarda con 2 decimales y las sumas se hacen en centavos enteros.

export const aCentavos = (n: number): number => Math.round((n + Number.EPSILON * Math.sign(n)) * 100);
export const deCentavos = (c: number): number => c / 100;

/** Redondea a 2 decimales (centavos). */
export const r2 = (n: number): number => deCentavos(aCentavos(n));

/** Suma importes en centavos enteros, sin errores de coma flotante. */
export function sumar(valores: Iterable<number>): number {
  let c = 0;
  for (const v of valores) c += aCentavos(v);
  return deCentavos(c);
}

// ---------- Formato es-AR ----------

const fARS = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const fUSD = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fDec = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fPct = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 0 });

const signo = (n: number) => (Math.round(n * 100) < 0 ? '−' : '');

/** $ 1.234.567 (sin decimales). */
export function fmtARS(n: number): string {
  const v = Math.round(Math.abs(n));
  return `${v === 0 ? '' : signo(n)}$ ${fARS.format(v)}`;
}

/** $ 1.234.567,89 (con decimales, para valores esperados exactos). */
export function fmtARSDec(n: number): string {
  return `${signo(n)}$ ${fDec.format(Math.abs(n))}`;
}

/** US$ 1.234,56 */
export function fmtUSD(n: number): string {
  return `${signo(n)}US$ ${fUSD.format(Math.abs(n))}`;
}

export function fmtMonto(n: number, moneda: Moneda): string {
  return moneda === 'USD' ? fmtUSD(n) : fmtARS(n);
}

/** Número sin símbolo: 1.234.567 (ARS) o 1.234,56 (USD). */
export function fmtNumero(n: number, moneda: Moneda = 'ARS'): string {
  return moneda === 'USD' ? fUSD.format(n) : fARS.format(Math.round(n));
}

export function fmtPct(n: number): string {
  return fPct.format(n);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** «nov 2026» */
export function fmtMes(m: Mes): string {
  const p = partes(m);
  return `${MESES[p.mes - 1]} ${p.anio}`;
}

/** «noviembre 2026» o «Noviembre» si `sinAnio`. */
export function fmtMesLargo(m: Mes, sinAnio = false): string {
  const p = partes(m);
  const nombre = MESES_LARGOS[p.mes - 1];
  return sinAnio ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : `${nombre} ${p.anio}`;
}

/** dd/mm/aaaa */
export function fmtFecha(f: Fecha): string {
  const p = partes(f);
  return `${String(p.dia).padStart(2, '0')}/${String(p.mes).padStart(2, '0')}/${p.anio}`;
}

/** dd/mm */
export function fmtDiaMes(f: Fecha): string {
  return fmtFecha(f).slice(0, 5);
}

/** «Sábado 28 de noviembre» */
export function fmtFechaLarga(f: Fecha): string {
  const p = partes(f);
  const d = new Date(Date.UTC(p.anio, p.mes - 1, p.dia)).getUTCDay();
  const dn = DIAS[d];
  return `${dn.charAt(0).toUpperCase() + dn.slice(1)} ${p.dia} de ${MESES_LARGOS[p.mes - 1]}`;
}

// ---------- Lectura de montos escritos por el usuario ----------

/**
 * Interpreta un monto escrito en formato es-AR: «85.000», «1.234,56», «12,5», «1500».
 * Devuelve null si no es un número.
 */
export function leerMonto(texto: string): number | null {
  let t = texto.replace(/[\s$US]/g, '');
  if (!t) return null;
  if (t.includes(',')) {
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, '');
  }
  if (!/^-?\d*\.?\d*$/.test(t) || t === '.' || t === '-') return null;
  const n = Number(t);
  return Number.isFinite(n) ? r2(n) : null;
}

/** Formatea lo que el usuario va escribiendo: puntos de miles y coma decimal. */
export function formatearMientrasEscribe(texto: string, decimales = 2): string {
  let t = texto.replace(/[^\d,.]/g, '');
  // Un punto escrito como decimal (teclado inglés) se toma como coma si tiene 1-2 dígitos después.
  if (!t.includes(',') && /\.\d{0,2}$/.test(t) && !/^\d{1,3}(\.\d{3})+$/.test(t)) {
    const i = t.lastIndexOf('.');
    t = t.slice(0, i).replace(/\./g, '') + ',' + t.slice(i + 1);
  }
  const [ent, ...resto] = t.split(',');
  const entero = ent.replace(/\./g, '').replace(/^0+(?=\d)/, '');
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (resto.length === 0 || decimales === 0) return conMiles;
  return `${conMiles || '0'},${resto.join('').slice(0, decimales)}`;
}

/** Valor numérico → texto editable es-AR («1.234,5»). */
export function montoATexto(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '';
  const [ent, dec] = String(r2(n)).split('.');
  const conMiles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec ? `${conMiles},${dec}` : conMiles;
}
