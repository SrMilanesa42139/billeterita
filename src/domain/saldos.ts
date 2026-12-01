import type { Contexto } from './contexto';
import type { Cuenta, Mes } from './tipos';
import { mes, sumarMeses } from './fechas';
import { sumar } from './dinero';
import { infoMovimiento } from './movimientos';
import { infoTraslado } from './traslados';
import { descubiertoDe } from './descubierto';

export interface SaldoCuenta {
  cuenta: Cuenta;
  inicial: number;
  entro: number;
  salio: number;
  /** En la moneda de la cuenta. */
  saldo: number;
  enPesos: number;
  /** null si no hay dólar cargado. */
  enDolares: number | null;
  /** Variación promedio por mes (moneda de la cuenta) en los N efectivo meses terminados. */
  variacionPromedio: number;
  variacionPesos: number;
  variacionDolares: number;
  /** Límite de descubierto (null = la cuenta no tiene). */
  limiteDescubierto: number | null;
  /** Cuánto descubierto se está usando hoy (moneda de la cuenta; 0 si el saldo es positivo). */
  descubiertoUsado: number;
  /** Saldo negativo sin descubierto, o por debajo del límite. */
  excedido: boolean;
}

export interface Totales {
  pesos: number;
  dolares: number | null;
  variacionPesos: number;
  variacionDolares: number;
  /** Descubierto usado, en pesos (ya está restado de «pesos»). */
  descubiertoPesos: number;
}

export interface Saldos {
  cuentas: SaldoCuenta[];
  diaADia: Totales;
  ahorros: Totales;
  total: Totales;
}

interface Acum {
  entro: number[];
  salio: number[];
  variacion: number[];
}

/** R5 · Saldos de cuentas (solo meses entre mes_inicio y mes actual). */
export function calcularSaldos(ctx: Contexto): Saldos {
  const acum = new Map<string, Acum>(ctx.cuentas.map((c) => [c.id, { entro: [], salio: [], variacion: [] }]));
  const desdeVar: Mes = sumarMeses(ctx.mesActual, -ctx.nEfectivo);
  const enVentana = (m: Mes) => ctx.nEfectivo > 0 && m >= desdeVar && m < ctx.mesActual;

  for (const mv of ctx.movimientos) {
    const a = acum.get(mv.cuenta_id);
    const info = infoMovimiento(mv, ctx);
    if (!a || !info.valido) continue;
    const m = mes(mv.fecha);
    if (ctx.enPeriodo(m)) {
      if (info.efecto > 0) a.entro.push(info.efecto);
      else a.salio.push(-info.efecto);
    }
    if (enVentana(m)) a.variacion.push(info.efecto);
  }
  for (const t of ctx.traslados) {
    const info = infoTraslado(t, ctx);
    if (!info.valido) continue;
    const m = mes(t.fecha);
    const d = acum.get(t.desde_cuenta_id);
    const h = t.hacia_cuenta_id ? acum.get(t.hacia_cuenta_id) : undefined;
    if (ctx.enPeriodo(m)) {
      d?.salio.push(info.sale);
      h?.entro.push(info.entra);
    }
    if (enVentana(m)) {
      d?.variacion.push(-info.sale);
      h?.variacion.push(info.entra);
    }
  }

  const dh = ctx.dolarHoy;
  const cuentas: SaldoCuenta[] = ctx.cuentas.map((c) => {
    const a = acum.get(c.id)!;
    const entro = sumar(a.entro);
    const salio = sumar(a.salio);
    const saldo = sumar([c.saldo_inicial || 0, entro, -salio]);
    const usd = c.moneda === 'USD';
    const variacionPromedio = ctx.nEfectivo > 0 ? sumar(a.variacion) / ctx.nEfectivo : 0;
    return {
      cuenta: c,
      inicial: c.saldo_inicial || 0,
      entro,
      salio,
      saldo,
      enPesos: usd ? saldo * dh : saldo,
      enDolares: dh ? (usd ? saldo : saldo / dh) : null,
      variacionPromedio,
      variacionPesos: usd ? variacionPromedio * dh : variacionPromedio,
      variacionDolares: usd ? variacionPromedio : dh ? variacionPromedio / dh : 0,
      ...descubiertoDe(c, saldo),
    };
  });

  const totales = (xs: SaldoCuenta[]): Totales => ({
    pesos: sumar(xs.map((x) => x.enPesos)),
    dolares: dh ? xs.reduce((s, x) => s + (x.enDolares ?? 0), 0) : null,
    variacionPesos: xs.reduce((s, x) => s + x.variacionPesos, 0),
    variacionDolares: xs.reduce((s, x) => s + x.variacionDolares, 0),
    descubiertoPesos: sumar(xs.map((x) => (x.cuenta.moneda === 'USD' ? x.descubiertoUsado * dh : x.descubiertoUsado))),
  });
  const diaADia = totales(cuentas.filter((x) => x.cuenta.tipo === 'dia_a_dia'));
  const ahorros = totales(cuentas.filter((x) => x.cuenta.tipo === 'ahorro'));
  return {
    cuentas,
    diaADia,
    ahorros,
    total: {
      pesos: sumar([diaADia.pesos, ahorros.pesos]),
      dolares: diaADia.dolares == null || ahorros.dolares == null ? null : diaADia.dolares + ahorros.dolares,
      variacionPesos: diaADia.variacionPesos + ahorros.variacionPesos,
      variacionDolares: diaADia.variacionDolares + ahorros.variacionDolares,
      descubiertoPesos: sumar([diaADia.descubiertoPesos, ahorros.descubiertoPesos]),
    },
  };
}
