import type { Contexto } from './contexto';
import type { Meta } from './tipos';
import { mes, mesesEntre } from './fechas';
import type { Saldos } from './saldos';

export type EstadoMeta = 'cumplida' | 'falta_fecha' | 'vencida' | 'vas_bien' | 'vas_atrasado';

export const NOMBRE_ESTADO: Record<EstadoMeta, string> = {
  cumplida: 'Cumplida',
  falta_fecha: 'Falta la fecha',
  vencida: 'Vencida',
  vas_bien: 'Vas bien',
  vas_atrasado: 'Vas atrasado',
};

export interface InfoMeta {
  meta: Meta;
  yaTenes: number;
  avance: number;
  falta: number;
  meses: number | null;
  /** null si falta la fecha. */
  necesitasPorMes: number | null;
  juntasPorMes: number;
  estado: EstadoMeta;
  /** necesitas por mes en pesos (para «¿Te alcanza?»). */
  necesitasPesos: number;
}

/** R11 · Metas. */
export function infoMeta(meta: Meta, ctx: Contexto, saldos: Saldos): InfoMeta {
  const usd = meta.moneda === 'USD';
  let yaTenes = 0;
  let juntasPorMes = 0;
  if (meta.cuenta_id) {
    const s = saldos.cuentas.find((x) => x.cuenta.id === meta.cuenta_id);
    if (s) {
      yaTenes = usd ? (s.enDolares ?? 0) : s.enPesos;
      juntasPorMes = usd ? s.variacionDolares : s.variacionPesos;
    }
  } else {
    yaTenes = usd ? (saldos.ahorros.dolares ?? 0) : saldos.ahorros.pesos;
    juntasPorMes = usd ? saldos.ahorros.variacionDolares : saldos.ahorros.variacionPesos;
  }
  const objetivo = meta.objetivo || 0;
  const avance = objetivo > 0 ? Math.max(0, Math.min(1, yaTenes / objetivo)) : 0;
  const falta = Math.max(0, objetivo - yaTenes);
  const meses = meta.fecha_limite ? Math.max(1, mesesEntre(ctx.mesActual, mes(meta.fecha_limite))) : null;
  const necesitasPorMes = falta === 0 ? 0 : meses == null ? null : falta / meses;

  let estado: EstadoMeta;
  if (falta === 0) estado = 'cumplida';
  else if (!meta.fecha_limite) estado = 'falta_fecha';
  else if (meta.fecha_limite < ctx.mesActual) estado = 'vencida';
  else if (juntasPorMes >= (necesitasPorMes ?? 0)) estado = 'vas_bien';
  else estado = 'vas_atrasado';

  const necesitasPesos = necesitasPorMes == null ? 0 : usd ? necesitasPorMes * ctx.dolarHoy : necesitasPorMes;
  return { meta, yaTenes, avance, falta, meses, necesitasPorMes, juntasPorMes, estado, necesitasPesos };
}

export interface TeAlcanza {
  necesitasPorMes: number;
  teSobrariaPromedio: number;
  diferencia: number;
  alcanza: boolean;
}

/** ¿Te alcanza? Σ necesitas por mes (en pesos) vs. promedio de «te sobraría» de la proyección. */
export function teAlcanza(metas: InfoMeta[], teSobrariaPromedio: number): TeAlcanza {
  const necesitasPorMes = metas.reduce((s, m) => s + m.necesitasPesos, 0);
  const diferencia = teSobrariaPromedio - necesitasPorMes;
  return { necesitasPorMes, teSobrariaPromedio, diferencia, alcanza: diferencia >= 0 };
}
