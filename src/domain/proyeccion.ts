import type { Contexto } from './contexto';
import type { Categoria, Mes } from './tipos';
import { sumarMeses } from './fechas';
import { sumar } from './dinero';
import { valorFijo } from './fijos';
import { cuotasPorCategoria, cuotasPorTarjeta } from './tarjetas';
import { debitosPorCategoria } from './debitos';
import type { MesResumen } from './resumen';
import { promedios } from './resumen';

export type MetodoProyeccion = 'fijos' | 'promedio' | 'sin_datos';

export const NOMBRE_METODO: Record<MetodoProyeccion, string> = {
  fijos: 'Fijos',
  promedio: 'Promedio',
  sin_datos: 'Sin datos',
};

export interface FilaProyeccion {
  categoria: Categoria;
  metodo: MetodoProyeccion;
  /** Promedio R8 (null si no hay meses terminados). */
  promedio: number | null;
  valores: number[];
  total: number;
}

export interface Proyeccion {
  meses: Mes[];
  ingresos: FilaProyeccion[];
  gastos: FilaProyeccion[];
  totalIngresos: number[];
  totalGastos: number[];
  teSobraria: number[];
  acumulado: number[];
  /** tarjeta_id → cuotas por mes */
  cuotasPorTarjeta: Map<string, number[]>;
  totalCuotas: number[];
  /** T(M) = T(M−1) + te sobraría(M); plataHoy = T0. */
  plataHoy: number;
  plataEstimada: number[];
  totales: { ingresos: number; gastos: number; teSobraria: number; cuotas: number };
  promedioTeSobraria: number;
}

/** R10 · Proyección a 12 meses (nominal, con el último dólar cargado). */
export function calcularProyeccion(ctx: Contexto, resumen: MesResumen[], plataHoy: number): Proyeccion {
  const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(ctx.mesActual, i + 1));
  const prom = promedios(ctx, resumen);
  // Compromisos de cada mes: cuotas de tarjeta + débitos automáticos de cuenta.
  const cuotasCat = meses.map((m) => {
    const total = new Map(cuotasPorCategoria(ctx, m));
    for (const [cat, v] of debitosPorCategoria(ctx, m)) total.set(cat, (total.get(cat) ?? 0) + v);
    return total;
  });
  const conFijo = new Set(ctx.fijos.map((f) => f.categoria_id));

  const filas = (tipo: 'ingreso' | 'gasto'): FilaProyeccion[] =>
    ctx.categorias
      .filter((c) => c.tipo === tipo)
      .map((c) => {
        const metodo: MetodoProyeccion = conFijo.has(c.id) ? 'fijos' : prom ? 'promedio' : 'sin_datos';
        const promedio = prom ? (prom.get(c.id) ?? 0) : null;
        const valores = meses.map((m, i) => {
          let base = 0;
          if (metodo === 'fijos') {
            base = sumar(ctx.fijos.filter((f) => f.categoria_id === c.id).map((f) => valorFijo(f, m, ctx.mesActual, ctx.dolar)));
          } else if (metodo === 'promedio') {
            base = promedio ?? 0;
          }
          return tipo === 'gasto' ? Math.max(base, cuotasCat[i].get(c.id) ?? 0) : base;
        });
        return { categoria: c, metodo, promedio, valores, total: valores.reduce((s, v) => s + v, 0) };
      })
      // Las categorías archivadas solo se muestran si aportan algo.
      .filter((f) => !f.categoria.archivada || f.total !== 0);

  const ingresos = filas('ingreso');
  const gastos = filas('gasto');
  const col = (fs: FilaProyeccion[], i: number) => fs.reduce((s, f) => s + f.valores[i], 0);
  const totalIngresos = meses.map((_, i) => col(ingresos, i));
  const totalGastos = meses.map((_, i) => col(gastos, i));
  const teSobraria = meses.map((_, i) => totalIngresos[i] - totalGastos[i]);
  const acumulado: number[] = [];
  const plataEstimada: number[] = [];
  teSobraria.forEach((v, i) => {
    acumulado.push((acumulado[i - 1] ?? 0) + v);
    plataEstimada.push((plataEstimada[i - 1] ?? plataHoy) + v);
  });

  const porTarjeta = new Map<string, number[]>();
  meses.forEach((m, i) => {
    for (const [t, v] of cuotasPorTarjeta(ctx, m)) {
      const arr = porTarjeta.get(t) ?? Array(12).fill(0);
      arr[i] += v;
      porTarjeta.set(t, arr);
    }
  });
  const totalCuotas = meses.map((_, i) => [...porTarjeta.values()].reduce((s, a) => s + a[i], 0));
  const suma = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
  const totalTeSobraria = suma(teSobraria);

  return {
    meses,
    ingresos,
    gastos,
    totalIngresos,
    totalGastos,
    teSobraria,
    acumulado,
    cuotasPorTarjeta: porTarjeta,
    totalCuotas,
    plataHoy,
    plataEstimada,
    totales: {
      ingresos: suma(totalIngresos),
      gastos: suma(totalGastos),
      teSobraria: totalTeSobraria,
      cuotas: suma(totalCuotas),
    },
    promedioTeSobraria: totalTeSobraria / 12,
  };
}
