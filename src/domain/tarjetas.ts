import type { Contexto } from './contexto';
import type { CompraTarjeta, Fecha, Mes, Tarjeta } from './tipos';
import { dia, mes, mesesEntre, rangoMeses, sumarMeses } from './fechas';
import { r2, sumar } from './dinero';
import { infoTraslado } from './traslados';

export interface InfoCompra {
  /** Cantidad de cuotas (1 en los débitos automáticos). */
  cuotas: number;
  /** Valor de cada cuota (en un débito automático, el monto por mes). */
  valorCuota: number;
  primera: Mes;
  /** Último mes que se cobra; null = débito automático sin fecha de fin. */
  ultima: Mes | null;
  /** Cuotas ya cobradas (en un débito: meses cobrados hasta hoy). */
  pagadas: number;
  /** Cuotas que faltan (en un débito: 0, no es una deuda). */
  faltan: number;
  teFaltaPagar: number;
  /** en_curso / pagada; un débito activo es «en_curso» y uno dado de baja (ya terminado) «pagada». */
  estado: 'en_curso' | 'pagada';
  cierre: number;
  debito: boolean;
}

/** dia_cierre vacío se trata como 31. */
export const diaCierre = (t?: Tarjeta | null): number => (t?.dia_cierre && t.dia_cierre > 0 ? t.dia_cierre : 31);

/** Primera cuota: si día(fecha) ≤ cierre → mes siguiente; si no → dos meses después. */
export function primeraCuota(fecha: Fecha, cierre: number): Mes {
  return sumarMeses(mes(fecha), dia(fecha) <= cierre ? 1 : 2);
}

/** R3 · Compra con tarjeta (o débito automático: mismo monto todos los meses, sin fin salvo que se dé de baja). */
export function infoCompra(c: CompraTarjeta, tarjeta: Tarjeta | undefined | null, mesActual: Mes): InfoCompra {
  const cierre = diaCierre(tarjeta);
  const primera = primeraCuota(c.fecha, cierre);
  if (c.debito_automatico) {
    const fin = c.fin ? mes(c.fin) : null;
    const hasta = fin && fin < mesActual ? fin : mesActual;
    return {
      cuotas: 1,
      valorCuota: c.monto_total,
      primera,
      ultima: fin,
      pagadas: Math.max(0, mesesEntre(primera, hasta) + 1),
      faltan: 0,
      teFaltaPagar: 0,
      estado: fin && fin < mesActual ? 'pagada' : 'en_curso',
      cierre,
      debito: true,
    };
  }
  const n = Math.max(1, Math.floor(c.cuotas || 1));
  const valorCuota = c.monto_total / n;
  const ultima = sumarMeses(primera, n - 1);
  const pagadas = Math.max(0, Math.min(n, mesesEntre(primera, mesActual) + 1));
  const faltan = n - pagadas;
  return {
    cuotas: n,
    valorCuota,
    primera,
    ultima,
    pagadas,
    faltan,
    teFaltaPagar: faltan * valorCuota,
    estado: faltan === 0 ? 'pagada' : 'en_curso',
    cierre,
    debito: false,
  };
}

/** Cuota (en pesos) que vence en el mes M; 0 si no cae. USD → × dólar(M). */
export function cuotaEnMes(c: CompraTarjeta, info: InfoCompra, m: Mes, dolar: (m: Mes) => number): number {
  if (m < info.primera || (info.ultima != null && m > info.ultima)) return 0;
  return c.moneda === 'USD' ? info.valorCuota * dolar(m) : info.valorCuota;
}

/** Compras con su info calculada (solo las de categorías de gasto y tarjetas existentes). */
export function comprasConInfo(ctx: Contexto) {
  return ctx.compras.map((c) => ({ compra: c, info: infoCompra(c, ctx.tarjeta.get(c.tarjeta_id), ctx.mesActual) }));
}

export function compraValida(c: CompraTarjeta, ctx: Contexto): boolean {
  const cat = ctx.categoria.get(c.categoria_id);
  return !!cat && cat.tipo === 'gasto' && ctx.tarjeta.has(c.tarjeta_id) && c.monto_total > 0;
}

/** Σ cuotas que vencen en M, por categoría (en pesos con dólar(M)). */
export function cuotasPorCategoria(ctx: Contexto, m: Mes): Map<string, number> {
  const out = new Map<string, number>();
  for (const { compra, info } of comprasConInfo(ctx)) {
    if (!compraValida(compra, ctx)) continue;
    const v = cuotaEnMes(compra, info, m, ctx.dolar);
    if (v) out.set(compra.categoria_id, (out.get(compra.categoria_id) ?? 0) + v);
  }
  return out;
}

/** Σ cuotas que vencen en M, por tarjeta (en pesos con dólar(M)). */
export function cuotasPorTarjeta(ctx: Contexto, m: Mes, dolar: (m: Mes) => number = ctx.dolar): Map<string, number> {
  const out = new Map<string, number>();
  for (const { compra, info } of comprasConInfo(ctx)) {
    if (!compraValida(compra, ctx)) continue;
    const v = cuotaEnMes(compra, info, m, dolar);
    if (v) out.set(compra.tarjeta_id, (out.get(compra.tarjeta_id) ?? 0) + v);
  }
  return out;
}

export interface TarjetaDelMes {
  tarjeta: Tarjeta;
  /** Cuotas y débitos que vencen este mes (en pesos; USD con dólar hoy). */
  cuotas: number;
  /** Lo que quedó sin pagar de los resúmenes anteriores (desde mes_inicio). Negativo = pagaste de más. */
  saldoAnterior: number;
  /** Lo pagado este mes (traslados hacia la tarjeta). */
  pagado: number;
  /** Lo que falta pagar: saldo anterior + cuotas del mes − pagado (mínimo 0). */
  falta: number;
  ultimoPago: Fecha | null;
}

/**
 * R6 · Tarjetas este mes: cuotas del mes actual (USD con dólar hoy) vs. pagos (traslados hacia la tarjeta).
 * Cambio pedido por el usuario respecto de la especificación: lo que no se pagó en meses anteriores
 * (por ejemplo, si se pagó el mínimo) se arrastra como «saldo anterior».
 */
export function tarjetasDelMes(ctx: Contexto): TarjetaDelMes[] {
  const cuotas = cuotasPorTarjeta(ctx, ctx.mesActual, () => ctx.dolarHoy);
  const anteriores = new Map<string, number[]>();
  for (const m of rangoMeses(ctx.mesInicio, sumarMeses(ctx.mesActual, -1))) {
    for (const [t, v] of cuotasPorTarjeta(ctx, m)) anteriores.set(t, [...(anteriores.get(t) ?? []), v]);
  }
  return ctx.tarjetas
    .map((t) => {
      const hacia = ctx.traslados.filter((tr) => tr.hacia_tarjeta_id === t.id);
      const pagos = hacia.filter((tr) => mes(tr.fecha) === ctx.mesActual);
      const pagosAntes = hacia.filter((tr) => ctx.enPeriodo(mes(tr.fecha)) && mes(tr.fecha) < ctx.mesActual);
      const pagado = sumar(pagos.map((tr) => infoTraslado(tr, ctx).valorPesos));
      const saldoAnterior = sumar([...(anteriores.get(t.id) ?? []), ...pagosAntes.map((tr) => -infoTraslado(tr, ctx).valorPesos)]);
      const c = r2(cuotas.get(t.id) ?? 0);
      const ultimoPago = pagos.reduce<Fecha | null>((u, p) => (!u || p.fecha > u ? p.fecha : u), null);
      return { tarjeta: t, cuotas: c, saldoAnterior, pagado, falta: Math.max(0, sumar([saldoAnterior, c, -pagado])), ultimoPago };
    })
    .filter((x) => !x.tarjeta.archivada || x.cuotas > 0 || x.falta > 0);
}

/** Lo pagado de la cuota de una compra puntual en el mes M («Cuota debitada» de esa compra). */
export function pagadoDeCompra(ctx: Contexto, compraId: string, m: Mes = ctx.mesActual): number {
  return sumar(ctx.traslados.filter((tr) => tr.compra_id === compraId && mes(tr.fecha) === m).map((tr) => infoTraslado(tr, ctx).valorPesos));
}
