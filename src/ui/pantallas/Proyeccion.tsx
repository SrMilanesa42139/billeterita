import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../estado';
import { Aviso, Chip, Pantalla, Tarjeta, cx } from '../componentes';
import { GraficoIngresosGastos } from '../Grafico';
import { TablaFija, type FilaTabla } from '../Tabla';
import { fmtARS, fmtMes } from '../../domain/dinero';
import { NOMBRE_METODO, type FilaProyeccion } from '../../domain/proyeccion';

export function ProyeccionPantalla() {
  const { calc } = useApp();
  const { proyeccion: p, ctx } = calc;
  const navigate = useNavigate();
  const [todas, setTodas] = useState(false);
  const valor = (n: number) => (Math.round(n) === 0 ? <span className="text-texto2">—</span> : fmtARS(n));
  const negativo = (n: number) => <span className={n < 0 ? 'text-gasto' : undefined}>{fmtARS(n)}</span>;

  const filasCat = (fs: FilaProyeccion[]): FilaTabla[] =>
    fs
      .filter((f) => todas || f.total !== 0)
      .map((f) => ({
        clave: f.categoria.id,
        titulo: f.categoria.nombre,
        sub: `${NOMBRE_METODO[f.metodo]}${f.metodo === 'promedio' && f.promedio != null ? ` · ${fmtARS(f.promedio)}` : ''}`,
        valores: [...f.valores.map(valor), fmtARS(f.total)],
        onClick: f.metodo === 'fijos' ? () => navigate('/fijos') : undefined,
      }));

  const filas: FilaTabla[] = [
    { clave: 's-ing', titulo: 'Ingresos', valores: [], tipo: 'seccion' },
    ...filasCat(p.ingresos),
    { clave: 't-ing', titulo: 'Total ingresos', valores: [...p.totalIngresos.map((v) => fmtARS(v)), fmtARS(p.totales.ingresos)], tipo: 'total' },
    { clave: 's-gas', titulo: 'Gastos', valores: [], tipo: 'seccion' },
    ...filasCat(p.gastos),
    { clave: 't-gas', titulo: 'Total gastos', valores: [...p.totalGastos.map((v) => fmtARS(v)), fmtARS(p.totales.gastos)], tipo: 'total' },
    { clave: 'sobra', titulo: 'Te sobraría', valores: [...p.teSobraria.map(negativo), negativo(p.totales.teSobraria)], tipo: 'destacada' },
    { clave: 'acum', titulo: 'Acumulado', valores: [...p.acumulado.map(negativo), ''], tipo: 'total' },
    ...(p.cuotasPorTarjeta.size
      ? [
          { clave: 's-cuo', titulo: 'Cuotas por tarjeta', valores: [], tipo: 'seccion' as const },
          ...[...p.cuotasPorTarjeta].map(([id, vals]) => ({
            clave: `c-${id}`,
            titulo: ctx.tarjeta.get(id)?.nombre ?? 'Tarjeta',
            valores: [...vals.map(valor), fmtARS(vals.reduce((s, v) => s + v, 0))],
          })),
          { clave: 'c-tot', titulo: 'Total cuotas', valores: [...p.totalCuotas.map(valor), fmtARS(p.totales.cuotas)], tipo: 'total' as const },
        ]
      : []),
    { clave: 's-plata', titulo: 'Tu plata', valores: [], tipo: 'seccion' },
    { clave: 'plata', titulo: 'Plata total estimada', sub: `Hoy: ${fmtARS(p.plataHoy)}`, valores: [...p.plataEstimada.map(negativo), ''], tipo: 'total' },
  ];

  const ultimo = p.plataEstimada[11] ?? p.plataHoy;
  return (
    <Pantalla titulo="Proyección" volver={false} ancho="ancho">
      <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-[14px] lg:order-2">
          <div className="grid grid-cols-2 gap-[14px] lg:grid-cols-1">
            <Tarjeta as="div">
              <p className="text-[13px] font-medium text-texto2">Te sobraría en 12 meses</p>
              <p className={cx('text-[20px] font-extrabold whitespace-nowrap tabular', p.totales.teSobraria >= 0 ? 'text-ingreso' : 'text-gasto')}>{fmtARS(p.totales.teSobraria)}</p>
              <p className="text-[12.5px] text-texto2">Promedio {fmtARS(p.promedioTeSobraria)}/mes</p>
            </Tarjeta>
            <Tarjeta as="div">
              <p className="text-[13px] font-medium text-texto2">Plata en {fmtMes(p.meses[11])}</p>
              <p className="text-[20px] font-extrabold whitespace-nowrap tabular">{fmtARS(ultimo)}</p>
              <p className="text-[12.5px] text-texto2">Hoy {fmtARS(p.plataHoy)}</p>
            </Tarjeta>
          </div>
          <Tarjeta titulo="Ingresos y gastos">
            <GraficoIngresosGastos titulo="Ingresos y gastos proyectados por mes" datos={p.meses.map((m, i) => ({ etiqueta: fmtMes(m).replace(' 20', " '"), ingresos: p.totalIngresos[i], gastos: p.totalGastos[i] }))} />
          </Tarjeta>
          <Aviso tono="info">
            Es una proyección nominal: sin inflación ni suba del dólar (usa {fmtARS(ctx.dolarHoy)}). Cada categoría usa sus fijos; si no tiene, el promedio de los últimos {ctx.nEfectivo || ctx.mesesPromedio} meses terminados. Los gastos nunca bajan de las cuotas que ya debés.
          </Aviso>
        </div>
        <Tarjeta
          className="lg:order-1"
          titulo="Próximos 12 meses"
          accion={
            <Chip activo={todas} onClick={() => setTodas((t) => !t)} className="!min-h-9 !px-3 !text-[13px]">
              {todas ? 'Ocultar vacías' : 'Ver todas'}
            </Chip>
          }
        >
          {ctx.nEfectivo === 0 && !ctx.fijos.length && (
            <Aviso tono="aviso" className="mb-3">
              Todavía no hay meses terminados para promediar. Cargá tus fijos (sueldo, alquiler…) en Más → Fijos para ver una proyección desde ya.
            </Aviso>
          )}
          <TablaFija etiqueta="Proyección por categoría y mes" columnas={[...p.meses.map(fmtMes), 'Total']} filas={filas} />
        </Tarjeta>
      </div>
    </Pantalla>
  );
}
