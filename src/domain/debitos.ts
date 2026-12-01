// Débitos automáticos de cuenta (luz, gas, seguro…): el mismo monto todos los meses desde una cuenta.
// No descuentan nada solos: el usuario confirma con «Debitado» y eso crea un movimiento (gasto) con debito_id.

import type { Contexto } from './contexto';
import type { DebitoCuenta, Fecha, Mes } from './tipos';
import { mes, partes, sumarDias } from './fechas';
import { sumar } from './dinero';

/** Cantidad de días del mes. */
export function diasDelMes(m: Mes): number {
  const p = partes(m);
  return new Date(Date.UTC(p.anio, p.mes, 0)).getUTCDate();
}

/** ¿El débito corre en el mes M? (entre «desde» y «fin»). */
export function debitoActivoEn(d: DebitoCuenta, m: Mes): boolean {
  return m >= mes(d.desde) && (!d.fin || m <= mes(d.fin));
}

/** Fecha del débito en el mes M (el día 31 en un mes de 30 cae el 30). null si no tiene día. */
export function fechaDebito(d: DebitoCuenta, m: Mes): Fecha | null {
  if (!d.dia) return null;
  const dia = Math.min(Math.max(1, d.dia), diasDelMes(m));
  return `${m.slice(0, 8)}${String(dia).padStart(2, '0')}`;
}

/** Lo ya debitado (confirmado con «Debitado») de ese débito en el mes M, en la moneda de la cuenta. */
export function debitadoEn(ctx: Contexto, d: DebitoCuenta, m: Mes): number {
  return sumar(ctx.movimientos.filter((mv) => mv.debito_id === d.id && mes(mv.fecha) === m).map((mv) => mv.monto));
}

export type CuandoDebito = 'pagado' | 'vencido' | 'hoy' | 'manana' | 'proximo' | 'sin_fecha';

export interface EstadoDebito {
  debito: DebitoCuenta;
  fecha: Fecha | null;
  debitado: number;
  /** Ya se confirmó con «Debitado» este mes. */
  pagado: boolean;
  cuando: CuandoDebito;
}

/** Débitos de cuenta del mes actual, con su estado (ordenados por fecha; los sin fecha al final). */
export function debitosDelMes(ctx: Contexto): EstadoDebito[] {
  const manana = sumarDias(ctx.hoy, 1);
  return ctx.debitos
    .filter((d) => debitoActivoEn(d, ctx.mesActual))
    .map((d) => {
      const fecha = fechaDebito(d, ctx.mesActual);
      const debitado = debitadoEn(ctx, d, ctx.mesActual);
      const pagado = debitado > 0;
      let cuando: CuandoDebito;
      if (pagado) cuando = 'pagado';
      else if (!fecha) cuando = 'sin_fecha';
      else if (fecha < ctx.hoy) cuando = 'vencido';
      else if (fecha === ctx.hoy) cuando = 'hoy';
      else if (fecha === manana) cuando = 'manana';
      else cuando = 'proximo';
      return { debito: d, fecha, debitado, pagado, cuando };
    })
    .sort((a, b) => (a.fecha ?? '9999') < (b.fecha ?? '9999') ? -1 : 1);
}

/**
 * Débitos que avisan: los de mañana y los de hoy, sin confirmar todavía.
 * Mañana puede ser el mes que viene (por ejemplo, el 30/11 avisa el débito del 1/12).
 */
export function debitosParaAvisar(ctx: Contexto): { debito: DebitoCuenta; fecha: Fecha; cuando: 'hoy' | 'manana' }[] {
  const out: { debito: DebitoCuenta; fecha: Fecha; cuando: 'hoy' | 'manana' }[] = [];
  const manana = sumarDias(ctx.hoy, 1);
  for (const [dia, cuando] of [[ctx.hoy, 'hoy'], [manana, 'manana']] as const) {
    const m = mes(dia);
    for (const d of ctx.debitos) {
      if (!debitoActivoEn(d, m) || fechaDebito(d, m) !== dia) continue;
      if (debitadoEn(ctx, d, m) > 0) continue;
      out.push({ debito: d, fecha: dia, cuando });
    }
  }
  return out;
}

/** Σ débitos de cuenta que caen en el mes M, por categoría (en pesos; USD × dólar(M)). Para la proyección. */
export function debitosPorCategoria(ctx: Contexto, m: Mes): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of ctx.debitos) {
    if (!debitoActivoEn(d, m)) continue;
    const cta = ctx.cuenta.get(d.cuenta_id);
    const v = cta?.moneda === 'USD' ? d.monto * ctx.dolar(m) : d.monto;
    out.set(d.categoria_id, (out.get(d.categoria_id) ?? 0) + v);
  }
  return out;
}
