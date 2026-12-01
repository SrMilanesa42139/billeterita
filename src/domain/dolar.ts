import type { DolarMensual, Mes } from './tipos';

/**
 * R1 · Dólar del mes.
 * dólar(M) = valor del último mes ≤ M con dólar cargado; si no hay ninguno ≤ M, el primero cargado;
 * si no hay ninguno, 0. Los meses futuros usan el último cargado (sin suba).
 */
export function crearDolar(dolares: DolarMensual[]): (m: Mes) => number {
  const ord = dolares
    .filter((d) => !d.deleted_at && d.valor > 0)
    .sort((a, b) => (a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : 0));
  const cache = new Map<Mes, number>();
  return (m: Mes) => {
    const c = cache.get(m);
    if (c !== undefined) return c;
    let v = 0;
    if (ord.length) {
      v = ord[0].valor;
      for (const d of ord) {
        if (d.mes <= m) v = d.valor;
        else break;
      }
    }
    cache.set(m, v);
    return v;
  };
}

export function dolarDelMes(dolares: DolarMensual[], m: Mes): number {
  return crearDolar(dolares)(m);
}
