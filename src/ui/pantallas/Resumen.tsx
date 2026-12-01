import { useState } from 'react';
import { useApp } from '../estado';
import { Chip, Pantalla, Tarjeta, Vacio } from '../componentes';
import { GraficoIngresosGastos } from '../Grafico';
import { TablaFija, type FilaTabla } from '../Tabla';
import { fmtARS, fmtMes, fmtMesLargo, fmtPct } from '../../domain/dinero';

export function ResumenPantalla() {
  const { calc } = useApp();
  const { resumen, ctx } = calc;
  const [todas, setTodas] = useState(false);
  if (!resumen.length)
    return (
      <Pantalla titulo="Resumen mensual">
        <Vacio titulo="Todavía no hay meses" texto={`Empezás a registrar en ${fmtMesLargo(ctx.mesInicio)}.`} />
      </Pantalla>
    );
  const meses = [...resumen].reverse();
  const valor = (n: number | undefined) => (n ? fmtARS(n) : <span className="text-texto2">—</span>);
  const filasCat = (tipo: 'ingreso' | 'gasto'): FilaTabla[] =>
    ctx.categorias
      .filter((c) => c.tipo === tipo && (todas || meses.some((m) => m.porCategoria.get(c.id))))
      .map((c) => ({ clave: c.id, titulo: c.nombre, valores: meses.map((m) => valor(m.porCategoria.get(c.id))) }));
  const filas: FilaTabla[] = [
    { clave: 's-i', titulo: 'Ingresos', valores: [], tipo: 'seccion' },
    ...filasCat('ingreso'),
    { clave: 't-i', titulo: 'Total ingresos', valores: meses.map((m) => fmtARS(m.ingresos)), tipo: 'total' },
    { clave: 's-g', titulo: 'Gastos', valores: [], tipo: 'seccion' },
    ...filasCat('gasto'),
    { clave: 't-g', titulo: 'Total gastos', valores: meses.map((m) => fmtARS(m.gastos)), tipo: 'total' },
    { clave: 'sobro', titulo: 'Te sobró', valores: meses.map((m) => <span className={m.teSobro < 0 ? 'text-gasto' : 'text-ingreso'}>{fmtARS(m.teSobro)}</span>), tipo: 'destacada' },
    { clave: 'ahorro', titulo: 'Pasaste a ahorro (neto)', valores: meses.map((m) => fmtARS(m.ahorroNeto)), tipo: 'total' },
    { clave: 'pct', titulo: '% de tus ingresos', valores: meses.map((m) => (m.pctAhorro == null ? '—' : fmtPct(m.pctAhorro))) },
  ];
  return (
    <Pantalla titulo="Resumen mensual" ancho="ancho">
      <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-[minmax(0,1fr)_340px]">
        <Tarjeta className="lg:order-2 lg:self-start" titulo="Ingresos y gastos">
          <GraficoIngresosGastos titulo="Ingresos y gastos por mes" datos={resumen.map((m) => ({ etiqueta: fmtMes(m.mes).replace(' 20', " '"), ingresos: m.ingresos, gastos: m.gastos }))} />
        </Tarjeta>
        <Tarjeta
          className="lg:order-1"
          titulo="Mes por mes"
          accion={
            <Chip activo={todas} onClick={() => setTodas((t) => !t)} className="!min-h-9 !px-3 !text-[13px]">
              {todas ? 'Ocultar vacías' : 'Ver todas'}
            </Chip>
          }
        >
          <p className="mb-2 text-[12.5px] text-texto2">En pesos. Los gastos incluyen las cuotas de tarjeta de cada mes.</p>
          <TablaFija etiqueta="Resumen por categoría y mes" columnas={meses.map((m) => (m.enCurso ? `${fmtMes(m.mes)} · en curso` : fmtMes(m.mes)))} resaltar={0} filas={filas} />
        </Tarjeta>
      </div>
    </Pantalla>
  );
}
