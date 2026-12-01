import { useNavigate } from 'react-router';
import { Plus, Target } from 'lucide-react';
import { useApp } from '../estado';
import { Barra, BotonIcono, Etiqueta, Pantalla, Tarjeta, Vacio, Boton, cx } from '../componentes';
import { fmtARS, fmtFecha, fmtMonto } from '../../domain/dinero';
import { NOMBRE_ESTADO } from '../../domain/metas';

export function MetasPantalla() {
  const { calc } = useApp();
  const { metas, teAlcanza, ctx } = calc;
  const navigate = useNavigate();
  const nueva = () => navigate('/cargar/meta');
  return (
    <Pantalla
      titulo="Metas"
      accion={
        <BotonIcono etiqueta="Nueva meta" onClick={nueva} className="!bg-primario !text-white">
          <Plus size={22} aria-hidden />
        </BotonIcono>
      }
    >
      {metas.length === 0 ? (
        <Vacio icono={<Target size={36} />} titulo="Todavía no tenés metas" texto="Un viaje, un fondo de emergencia, cambiar el auto… Poné cuánto y para cuándo, y la app te dice si llegás.">
          <Boton className="mt-2 px-6" onClick={nueva}>
            Crear una meta
          </Boton>
        </Vacio>
      ) : (
        <div className="flex flex-col gap-[14px]">
          {metas.map((m) => {
            const tono = m.estado === 'vas_bien' || m.estado === 'cumplida' ? 'ingreso' : m.estado === 'vencida' ? 'gasto' : 'aviso';
            const mon = m.meta.moneda;
            return (
              <Tarjeta key={m.meta.id} as="div" className="!p-0">
                <button type="button" className="w-full p-[18px] text-left active:opacity-80" onClick={() => navigate(`/cargar/meta?id=${m.meta.id}`)}>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h2 className="truncate text-[17px] font-bold">{m.meta.nombre}</h2>
                    <Etiqueta tono={tono}>{NOMBRE_ESTADO[m.estado]}</Etiqueta>
                  </div>
                  <p className="mb-3 text-[12.5px] text-texto2">
                    {m.meta.cuenta_id ? ctx.cuenta.get(m.meta.cuenta_id)?.nombre : 'Todos tus ahorros'}
                    {m.meta.fecha_limite ? ` · hasta el ${fmtFecha(m.meta.fecha_limite)}` : ''}
                  </p>
                  <Barra valor={m.avance} etiqueta={`Avance de ${m.meta.nombre}`} />
                  <div className="mt-1.5 flex justify-between text-[13px] font-semibold tabular">
                    <span>
                      {fmtMonto(m.yaTenes, mon)} <span className="font-medium text-texto2">de {fmtMonto(m.meta.objetivo, mon)}</span>
                    </span>
                    <span>{Math.round(m.avance * 100)}%</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-[12px] bg-campo px-3 py-2.5 text-[12px]">
                    <div>
                      <dt className="text-texto2">Te falta</dt>
                      <dd className="text-[13.5px] font-bold whitespace-nowrap tabular">{fmtMonto(m.falta, mon)}</dd>
                    </div>
                    <div>
                      <dt className="text-texto2">Necesitás/mes</dt>
                      <dd className="text-[13.5px] font-bold whitespace-nowrap tabular">{m.necesitasPorMes == null ? '—' : fmtMonto(m.necesitasPorMes, mon)}</dd>
                    </div>
                    <div>
                      <dt className="text-texto2">Juntás/mes</dt>
                      <dd className={cx('text-[13.5px] font-bold whitespace-nowrap tabular', m.juntasPorMes < 0 && 'text-gasto')}>{ctx.nEfectivo ? fmtMonto(m.juntasPorMes, mon) : '—'}</dd>
                    </div>
                  </dl>
                </button>
              </Tarjeta>
            );
          })}

          <Tarjeta titulo="¿Te alcanza?">
            <dl className="flex flex-col gap-2 text-[14px]">
              <div className="flex justify-between gap-3">
                <dt className="text-texto2">Necesitás juntar por mes (todas las metas)</dt>
                <dd className="font-bold tabular">{fmtARS(teAlcanza.necesitasPorMes)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-texto2">Te sobraría por mes, en promedio</dt>
                <dd className="font-bold tabular">{fmtARS(teAlcanza.teSobrariaPromedio)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-borde pt-2">
                <dt className="font-semibold">Diferencia</dt>
                <dd className={cx('font-extrabold tabular', teAlcanza.alcanza ? 'text-ingreso' : 'text-gasto')}>{fmtARS(teAlcanza.diferencia)}</dd>
              </div>
            </dl>
            <div className={cx('mt-3 rounded-[12px] px-3.5 py-2.5 text-[14px] font-bold', teAlcanza.alcanza ? 'bg-ingreso-suave text-ingreso' : 'bg-gasto-suave text-gasto')}>
              {teAlcanza.alcanza ? '✓ Te alcanza para todas tus metas.' : '✗ No te alcanza: revisá plazos u objetivos.'}
            </div>
            <p className="mt-2 text-[12.5px] text-texto2">«Juntás por mes» es cuánto creció esa cuenta por mes en promedio en los últimos meses terminados.</p>
          </Tarjeta>
        </div>
      )}
    </Pantalla>
  );
}
