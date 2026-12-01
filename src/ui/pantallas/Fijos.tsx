import { useNavigate } from 'react-router';
import { CalendarClock, Plus } from 'lucide-react';
import { useApp } from '../estado';
import { Boton, BotonIcono, Etiqueta, Pantalla, Tarjeta, Vacio, cx } from '../componentes';
import { fmtMes, fmtMonto } from '../../domain/dinero';
import { sumarMeses } from '../../domain/fechas';
import { NOMBRE_FRECUENCIA, caeEn } from '../../domain/fijos';

export function FijosPantalla() {
  const { calc } = useApp();
  const { ctx } = calc;
  const navigate = useNavigate();
  const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(ctx.mesActual, i + 1));
  const nuevo = () => navigate('/cargar/fijo');
  const grupos = (['ingreso', 'gasto'] as const).map((tipo) => ({
    tipo,
    fijos: ctx.fijos.filter((f) => (ctx.categoria.get(f.categoria_id)?.tipo ?? 'gasto') === tipo),
  }));
  return (
    <Pantalla
      titulo="Fijos"
      accion={
        <BotonIcono etiqueta="Nuevo fijo" onClick={nuevo} className="!bg-primario !text-white">
          <Plus size={22} aria-hidden />
        </BotonIcono>
      }
    >
      {ctx.fijos.length === 0 ? (
        <Vacio icono={<CalendarClock size={36} />} titulo="Sin fijos todavía" texto="Anotá lo que ya sabés que vas a cobrar o pagar: sueldo, aguinaldo, alquiler, prepaga, suscripciones. Se usan para la proyección.">
          <Boton className="mt-2 px-6" onClick={nuevo}>
            Agregar un fijo
          </Boton>
        </Vacio>
      ) : (
        <div className="flex flex-col gap-[14px]">
          {grupos.map(
            (g) =>
              g.fijos.length > 0 && (
                <Tarjeta key={g.tipo} titulo={g.tipo === 'ingreso' ? 'Ingresos fijos' : 'Gastos fijos'}>
                  <div className="flex flex-col divide-y divide-borde">
                    {g.fijos.map((f) => (
                      <button key={f.id} type="button" onClick={() => navigate(`/cargar/fijo?id=${f.id}`)} className="py-3 text-left active:opacity-70">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold">{f.concepto}</p>
                            <p className="text-[12.5px] text-texto2">
                              {ctx.categoria.get(f.categoria_id)?.nombre} · {NOMBRE_FRECUENCIA[f.frecuencia]}
                            </p>
                          </div>
                          <p className={cx('shrink-0 text-[15px] font-bold tabular', g.tipo === 'ingreso' ? 'text-ingreso' : '')}>{fmtMonto(f.monto, f.moneda)}</p>
                        </div>
                        <div className="mt-2 flex gap-1" aria-label={`Meses en que cae: ${meses.filter((m) => caeEn(f, m, ctx.mesActual)).map(fmtMes).join(', ') || 'ninguno en los próximos 12'}`}>
                          {meses.map((m) => (
                            <span key={m} title={fmtMes(m)} className={cx('h-6 flex-1 rounded-[6px] text-center text-[10px] font-bold leading-6', caeEn(f, m, ctx.mesActual) ? 'bg-primario text-white' : 'bg-campo text-texto2')}>
                              {fmtMes(m).slice(0, 1).toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                </Tarjeta>
              ),
          )}
          <p className="px-1 text-[12.5px] text-texto2">
            Cada barrita es uno de los próximos 12 meses (desde {fmtMes(meses[0])}). En azul, los meses en que cae. <Etiqueta tono="info">Solo proyección</Etiqueta>
          </p>
        </div>
      )}
    </Pantalla>
  );
}
