import type { Contexto } from './contexto';
import type { Mes } from './tipos';
import { mes, rangoMeses, sumarMeses } from './fechas';
import { sumar } from './dinero';
import { infoMovimiento } from './movimientos';
import { infoTraslado } from './traslados';
import { cuotasPorCategoria } from './tarjetas';

export interface MesResumen {
  mes: Mes;
  enCurso: boolean;
  /** categoria_id → pesos */
  porCategoria: Map<string, number>;
  ingresos: number;
  gastos: number;
  teSobro: number;
  ahorroNeto: number;
  /** pasaste a ahorro ÷ ingresos (null si no hubo ingresos). */
  pctAhorro: number | null;
}

/** R7 · Resumen mensual: cada mes desde mes_inicio hasta el mes actual. */
export function resumenMensual(ctx: Contexto): MesResumen[] {
  const meses = rangoMeses(ctx.mesInicio, ctx.mesActual);
  const porMes = new Map<Mes, Map<string, number[]>>(meses.map((m) => [m, new Map()]));
  const ahorro = new Map<Mes, number[]>(meses.map((m) => [m, []]));

  const agregar = (m: Mes, cat: string, v: number) => {
    const mm = porMes.get(m);
    if (!mm) return;
    const arr = mm.get(cat);
    if (arr) arr.push(v);
    else mm.set(cat, [v]);
  };

  for (const mv of ctx.movimientos) {
    const info = infoMovimiento(mv, ctx);
    if (info.valido) agregar(mes(mv.fecha), mv.categoria_id, info.enPesos);
  }
  for (const m of meses) {
    for (const [cat, v] of cuotasPorCategoria(ctx, m)) agregar(m, cat, v);
  }
  for (const t of ctx.traslados) {
    const info = infoTraslado(t, ctx);
    if (info.valido && info.ahorroNeto) ahorro.get(mes(t.fecha))?.push(info.ahorroNeto);
  }

  return meses.map((m) => {
    const porCategoria = new Map<string, number>();
    const ing: number[] = [];
    const gas: number[] = [];
    for (const [cat, vals] of porMes.get(m)!) {
      const total = sumar(vals);
      porCategoria.set(cat, total);
      if (ctx.categoria.get(cat)?.tipo === 'ingreso') ing.push(total);
      else gas.push(total);
    }
    const ingresos = sumar(ing);
    const gastos = sumar(gas);
    const ahorroNeto = sumar(ahorro.get(m)!);
    return {
      mes: m,
      enCurso: m === ctx.mesActual,
      porCategoria,
      ingresos,
      gastos,
      teSobro: sumar([ingresos, -gastos]),
      ahorroNeto,
      pctAhorro: ingresos ? ahorroNeto / ingresos : null,
    };
  });
}

/**
 * R8 · Promedio por categoría en los N efectivo meses terminados más recientes.
 * Devuelve null si N efectivo = 0 (sin datos).
 */
export function promedios(ctx: Contexto, resumen: MesResumen[]): Map<string, number> | null {
  if (ctx.nEfectivo === 0) return null;
  const desde = sumarMeses(ctx.mesActual, -ctx.nEfectivo);
  const sumas = new Map<string, number[]>();
  for (const r of resumen) {
    if (r.mes < desde || r.mes >= ctx.mesActual) continue;
    for (const [cat, v] of r.porCategoria) {
      const arr = sumas.get(cat);
      if (arr) arr.push(v);
      else sumas.set(cat, [v]);
    }
  }
  const out = new Map<string, number>();
  for (const [cat, vals] of sumas) out.set(cat, sumar(vals) / ctx.nEfectivo);
  return out;
}
