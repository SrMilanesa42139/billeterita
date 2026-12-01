// Gráfico de barras ingresos vs. gastos (un solo eje, leyenda siempre visible, tooltip al tocar).
// Colores validados con la skill dataviz (claro y oscuro); la tabla de la pantalla es la vista accesible.

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fmtARS } from '../domain/dinero';

export interface PuntoGrafico {
  etiqueta: string;
  ingresos: number;
  gastos: number;
}

const abreviar = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;
  if (a >= 1e3) return `${Math.round(n / 1e3).toLocaleString('es-AR')} k`;
  return String(Math.round(n));
};

export function GraficoIngresosGastos({ datos, titulo }: { datos: PuntoGrafico[]; titulo: string }) {
  return (
    <figure aria-label={titulo}>
      <div className="mb-2 flex flex-wrap gap-4 text-[13px] font-semibold text-texto2" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] bg-graf-ingreso" /> Ingresos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] bg-graf-gasto" /> Gastos
        </span>
      </div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--color-borde)" />
            <XAxis dataKey="etiqueta" tickLine={false} axisLine={{ stroke: 'var(--color-borde)' }} tick={{ fill: 'var(--color-texto2)', fontSize: 11 }} interval="preserveStartEnd" />
            <YAxis tickFormatter={abreviar} tickLine={false} axisLine={false} width={52} tick={{ fill: 'var(--color-texto2)', fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: 'var(--color-segmento)' }}
              contentStyle={{
                background: 'var(--color-superficie)',
                border: '1px solid var(--color-borde)',
                borderRadius: 12,
                color: 'var(--color-texto)',
                fontSize: 13,
                fontWeight: 600,
              }}
              labelStyle={{ color: 'var(--color-texto)', fontWeight: 700 }}
              itemStyle={{ color: 'var(--color-texto)' }}
              formatter={(v, n) => [fmtARS(Number(v)), n === 'ingresos' ? 'Ingresos' : 'Gastos']}
            />
            <Bar dataKey="ingresos" name="ingresos" fill="var(--color-graf-ingreso)" radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="gastos" name="gastos" fill="var(--color-graf-gasto)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
