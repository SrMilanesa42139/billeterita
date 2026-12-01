import type { Fecha, Mes } from './tipos';

// Fechas como texto ISO: sin zonas horarias ni sorpresas con el horario de verano.

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Mes (primer día) de una fecha 'AAAA-MM-DD'. */
export function mes(fecha: Fecha): Mes {
  return `${fecha.slice(0, 7)}-01`;
}

export function partes(fecha: Fecha): { anio: number; mes: number; dia: number } {
  return {
    anio: Number(fecha.slice(0, 4)),
    mes: Number(fecha.slice(5, 7)),
    dia: Number(fecha.slice(8, 10)) || 1,
  };
}

export function dia(fecha: Fecha): number {
  return partes(fecha).dia;
}

/** meses(a → b) = (año(b) − año(a)) × 12 + mes(b) − mes(a). */
export function mesesEntre(a: Fecha, b: Fecha): number {
  const pa = partes(a);
  const pb = partes(b);
  return (pb.anio - pa.anio) * 12 + pb.mes - pa.mes;
}

export function sumarMeses(m: Fecha, n: number): Mes {
  const p = partes(m);
  const total = p.anio * 12 + (p.mes - 1) + n;
  const anio = Math.floor(total / 12);
  const mm = total - anio * 12 + 1;
  return `${pad(anio, 4)}-${pad(mm)}-01`;
}

/** Lista de meses desde `desde` hasta `hasta` inclusive (vacía si desde > hasta). */
export function rangoMeses(desde: Mes, hasta: Mes): Mes[] {
  const n = mesesEntre(desde, hasta);
  const out: Mes[] = [];
  for (let i = 0; i <= n; i++) out.push(sumarMeses(desde, i));
  return out;
}

/** Fecha local de hoy como 'AAAA-MM-DD' (solo para la UI: el dominio recibe "hoy" por parámetro). */
export function hoyLocal(d: Date = new Date()): Fecha {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function sumarDias(fecha: Fecha, n: number): Fecha {
  const p = partes(fecha);
  const d = new Date(Date.UTC(p.anio, p.mes - 1, p.dia + n));
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function esFechaValida(fecha: unknown): fecha is Fecha {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const p = partes(fecha);
  const d = new Date(Date.UTC(p.anio, p.mes - 1, p.dia));
  return d.getUTCFullYear() === p.anio && d.getUTCMonth() === p.mes - 1 && d.getUTCDate() === p.dia;
}
