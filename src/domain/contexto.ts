import type { Categoria, CompraTarjeta, Cuenta, Datos, DebitoCuenta, Fecha, Fijo, Meta, Mes, Movimiento, Tarjeta, Traslado, DolarMensual } from './tipos';
import { mes, mesesEntre } from './fechas';
import { crearDolar } from './dolar';

/** Datos filtrados (sin borrados) + índices + "hoy". Lo comparten todas las reglas. */
export interface Contexto {
  hoy: Fecha;
  mesActual: Mes;
  mesInicio: Mes;
  mesesPromedio: number;
  /** N efectivo = máx(0, mín(meses_promedio, meses(mes_inicio → mes actual))). */
  nEfectivo: number;
  dolar: (m: Mes) => number;
  dolarHoy: number;
  hayDolar: boolean;
  categorias: Categoria[];
  cuentas: Cuenta[];
  tarjetas: Tarjeta[];
  dolares: DolarMensual[];
  movimientos: Movimiento[];
  compras: CompraTarjeta[];
  traslados: Traslado[];
  fijos: Fijo[];
  /** Débitos automáticos de cuenta. */
  debitos: DebitoCuenta[];
  metas: Meta[];
  categoria: Map<string, Categoria>;
  cuenta: Map<string, Cuenta>;
  tarjeta: Map<string, Tarjeta>;
  /** ¿El mes M está entre mes_inicio y el mes actual? (afecta saldos) */
  enPeriodo: (m: Mes) => boolean;
}

const vivos = <T extends { deleted_at?: string | null }>(xs: T[]) => xs.filter((x) => !x.deleted_at);

export function crearContexto(datos: Datos, hoy: Fecha): Contexto {
  const mesActual = mes(hoy);
  const mesInicio = datos.ajustes?.mes_inicio ? mes(datos.ajustes.mes_inicio) : mesActual;
  const mesesPromedio = Math.min(12, Math.max(1, datos.ajustes?.meses_promedio ?? 3));
  const nEfectivo = Math.max(0, Math.min(mesesPromedio, mesesEntre(mesInicio, mesActual)));
  const dolares = vivos(datos.dolar_mensual);
  const dolar = crearDolar(dolares);
  const categorias = vivos(datos.categorias).sort((a, b) => a.orden - b.orden);
  const cuentas = vivos(datos.cuentas).sort((a, b) => a.orden - b.orden);
  const tarjetas = vivos(datos.tarjetas).sort((a, b) => a.orden - b.orden);
  return {
    hoy,
    mesActual,
    mesInicio,
    mesesPromedio,
    nEfectivo,
    dolar,
    dolarHoy: dolar(mesActual),
    hayDolar: dolares.some((d) => d.valor > 0),
    categorias,
    cuentas,
    tarjetas,
    dolares,
    movimientos: vivos(datos.movimientos),
    compras: vivos(datos.compras_tarjeta),
    traslados: vivos(datos.traslados),
    fijos: vivos(datos.fijos),
    debitos: vivos(datos.debitos_cuenta ?? []),
    metas: vivos(datos.metas),
    categoria: new Map(categorias.map((c) => [c.id, c])),
    cuenta: new Map(cuentas.map((c) => [c.id, c])),
    tarjeta: new Map(tarjetas.map((t) => [t.id, t])),
    enPeriodo: (m: Mes) => m >= mesInicio && m <= mesActual,
  };
}
