import type { Contexto } from './contexto';
import type { CompraTarjeta, DebitoCuenta, DolarMensual, Fijo, Meta, Movimiento, Traslado } from './tipos';
import { esFechaValida, mes } from './fechas';
import { diaCierre, primeraCuota } from './tarjetas';
import { fmtMes } from './dinero';

// R12 · Validaciones. Devuelven mensajes cortos para mostrar en la UI (equivalen a los «Revisar: …» del Excel).

const FECHA_MINIMA = '2000-01-01';

function validarFecha(f: string | null | undefined, errores: string[], obligatoria = true) {
  if (!f) {
    if (obligatoria) errores.push('Falta la fecha.');
    return;
  }
  if (!esFechaValida(f)) errores.push('La fecha no es válida.');
  else if (f < FECHA_MINIMA) errores.push('La fecha es anterior al año 2000.');
  else if (f > '2100-12-31') errores.push('La fecha es demasiado lejana.');
}

const montoOk = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

export function validarMovimiento(m: Partial<Movimiento>, ctx: Contexto): string[] {
  const e: string[] = [];
  if (!montoOk(m.monto)) e.push('El monto tiene que ser mayor a 0.');
  if (!m.categoria_id || !ctx.categoria.has(m.categoria_id)) e.push('Elegí una categoría.');
  if (!m.cuenta_id || !ctx.cuenta.has(m.cuenta_id)) e.push('Elegí una cuenta.');
  validarFecha(m.fecha, e);
  return e;
}

export function validarCompra(c: Partial<CompraTarjeta>, ctx: Contexto): string[] {
  const e: string[] = [];
  if (!montoOk(c.monto_total)) e.push('El monto tiene que ser mayor a 0.');
  if (!c.tarjeta_id || !ctx.tarjeta.has(c.tarjeta_id)) e.push('Elegí una tarjeta.');
  const cat = c.categoria_id ? ctx.categoria.get(c.categoria_id) : undefined;
  if (!cat) e.push('Elegí una categoría.');
  else if (cat.tipo !== 'gasto') e.push('La categoría de una compra tiene que ser de gasto.');
  if (!Number.isInteger(c.cuotas) || (c.cuotas ?? 0) < 1 || (c.cuotas ?? 0) > 72) e.push('Las cuotas van de 1 a 72.');
  validarFecha(c.fecha, e);
  if (c.debito_automatico && c.fin && c.fecha && esFechaValida(c.fecha)) {
    const primera = primeraCuota(c.fecha, diaCierre(c.tarjeta_id ? ctx.tarjeta.get(c.tarjeta_id) : null));
    if (mes(c.fin) < primera) e.push(`El último mes no puede ser anterior al primer cobro (${fmtMes(primera)}).`);
  }
  return e;
}

export function validarTraslado(t: Partial<Traslado>, ctx: Contexto): string[] {
  const e: string[] = [];
  if (!montoOk(t.sale)) e.push('Lo que sale tiene que ser mayor a 0.');
  if (t.entra != null && !montoOk(t.entra)) e.push('Lo que entra tiene que ser mayor a 0.');
  if (!t.desde_cuenta_id || !ctx.cuenta.has(t.desde_cuenta_id)) e.push('Elegí la cuenta de donde sale.');
  const haciaCta = !!t.hacia_cuenta_id;
  const haciaTarj = !!t.hacia_tarjeta_id;
  if (haciaCta === haciaTarj) e.push('Elegí hacia dónde va (una cuenta o una tarjeta).');
  if (haciaCta && t.hacia_cuenta_id === t.desde_cuenta_id) e.push('«Desde» y «Hacia» no pueden ser la misma cuenta.');
  validarFecha(t.fecha, e);
  return e;
}

export function validarFijo(f: Partial<Fijo>, ctx: Contexto): string[] {
  const e: string[] = [];
  if (!f.concepto?.trim()) e.push('Poné un concepto.');
  if (!montoOk(f.monto)) e.push('El monto tiene que ser mayor a 0.');
  if (!f.categoria_id || !ctx.categoria.has(f.categoria_id)) e.push('Elegí una categoría.');
  validarFecha(f.primer_mes, e, false);
  return e;
}

export function validarMeta(m: Partial<Meta>, ctx: Contexto): string[] {
  const e: string[] = [];
  if (!m.nombre?.trim()) e.push('Poné un nombre.');
  if (!montoOk(m.objetivo)) e.push('El objetivo tiene que ser mayor a 0.');
  if (m.cuenta_id && !ctx.cuenta.has(m.cuenta_id)) e.push('La cuenta no existe.');
  validarFecha(m.fecha_limite, e, false);
  return e;
}

export function validarDolar(d: Partial<DolarMensual>): string[] {
  const e: string[] = [];
  if (!montoOk(d.valor)) e.push('El dólar tiene que ser mayor a 0.');
  validarFecha(d.mes, e);
  return e;
}

export function validarDebito(d: Partial<DebitoCuenta>, ctx: Contexto): string[] {
  const e: string[] = [];
  if (!d.descripcion?.trim()) e.push('Poné qué es (ej.: Luz).');
  if (!montoOk(d.monto)) e.push('El monto tiene que ser mayor a 0.');
  if (!d.cuenta_id || !ctx.cuenta.has(d.cuenta_id)) e.push('Elegí la cuenta de la que se debita.');
  const cat = d.categoria_id ? ctx.categoria.get(d.categoria_id) : undefined;
  if (!cat) e.push('Elegí una categoría.');
  else if (cat.tipo !== 'gasto') e.push('La categoría tiene que ser de gasto.');
  if (d.dia != null && (!Number.isInteger(d.dia) || d.dia < 1 || d.dia > 31)) e.push('El día de débito va de 1 a 31.');
  validarFecha(d.desde, e);
  validarFecha(d.fin, e, false);
  if (d.desde && d.fin && mes(d.fin) < mes(d.desde)) e.push('El último mes no puede ser anterior al primero.');
  return e;
}
