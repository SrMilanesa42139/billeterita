import { useNavigate, useSearchParams } from 'react-router';
import { CreditCard, Plus } from 'lucide-react';
import { useApp } from '../estado';
import { BotonIcono, Chip, Etiqueta, Pantalla, Tarjeta, Vacio } from '../componentes';
import { fmtARS, fmtFecha, fmtMes, fmtMonto } from '../../domain/dinero';

export function TarjetasPantalla() {
  const { calc } = useApp();
  const { ctx, compras } = calc;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filtro = params.get('tarjeta') ?? '';
  const estado = params.get('estado') ?? 'en_curso';
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };
  const lista = compras
    .filter((c) => (!filtro || c.compra.tarjeta_id === filtro) && (estado === 'todas' || c.info.estado === estado))
    .sort((a, b) => (a.compra.fecha < b.compra.fecha ? 1 : -1));
  const deuda = compras
    .filter((c) => !filtro || c.compra.tarjeta_id === filtro)
    .reduce((s, c) => s + (c.compra.moneda === 'USD' ? c.info.teFaltaPagar * ctx.dolarHoy : c.info.teFaltaPagar), 0);
  // Débitos automáticos activos: cuánto suman por mes (no son deuda: siguen hasta que se den de baja).
  const debitosPorMes = compras
    .filter((c) => c.info.debito && c.info.estado === 'en_curso' && (!filtro || c.compra.tarjeta_id === filtro))
    .reduce((s, c) => s + (c.compra.moneda === 'USD' ? c.info.valorCuota * ctx.dolarHoy : c.info.valorCuota), 0);

  return (
    <Pantalla
      titulo="Tarjetas"
      accion={
        <BotonIcono etiqueta="Nueva compra" onClick={() => navigate('/cargar/compra')} className="!bg-primario !text-white">
          <Plus size={22} aria-hidden />
        </BotonIcono>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <Chip activo={!filtro} onClick={() => set('tarjeta', '')}>
          Todas
        </Chip>
        {ctx.tarjetas.map((t) => (
          <Chip key={t.id} activo={filtro === t.id} onClick={() => set('tarjeta', t.id)}>
            {t.nombre}
          </Chip>
        ))}
      </div>
      <Tarjeta as="div" className="mb-[14px]">
        <p className="text-[13px] font-medium text-texto2">Te falta pagar en cuotas</p>
        <p className="text-[26px] font-extrabold tabular">{fmtARS(deuda)}</p>
        <p className="text-[12.5px] text-texto2">Incluye las cuotas de este mes. Las compras en US$ se pasan con el dólar de hoy.</p>
        {debitosPorMes > 0 && (
          <p className="mt-2 border-t border-borde pt-2 text-[13.5px] font-semibold">
            Débitos automáticos: <span className="tabular">{fmtARS(debitosPorMes)}</span> por mes
          </p>
        )}
      </Tarjeta>
      <div className="mb-3 flex gap-2">
        {([['en_curso', 'En curso'], ['pagada', 'Pagadas'], ['todas', 'Todas']] as const).map(([v, t]) => (
          <Chip key={v} activo={estado === v} onClick={() => set('estado', v)}>
            {t}
          </Chip>
        ))}
      </div>
      {lista.length === 0 ? (
        <Vacio icono={<CreditCard size={36} />} titulo="No hay compras para mostrar" texto="Cargá una compra con el + de abajo → Compra con tarjeta." />
      ) : (
        <div className="flex flex-col gap-2.5">
          {lista.map(({ compra: c, info }) => (
            <Tarjeta key={c.id} as="div" className="!p-0">
              <button type="button" onClick={() => navigate(`/cargar/compra?id=${c.id}`)} className="w-full p-4 text-left active:opacity-80">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold">{c.descripcion || ctx.categoria.get(c.categoria_id)?.nombre}</p>
                    <p className="text-[12.5px] text-texto2">
                      {fmtFecha(c.fecha)} · {ctx.tarjeta.get(c.tarjeta_id)?.nombre} · {ctx.categoria.get(c.categoria_id)?.nombre}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[15px] font-bold tabular">{fmtMonto(c.monto_total, c.moneda)}</p>
                    {info.debito ? (
                      info.estado === 'pagada' ? <Etiqueta>Dado de baja</Etiqueta> : <Etiqueta tono="info">Débito automático</Etiqueta>
                    ) : info.estado === 'pagada' ? (
                      <Etiqueta tono="ingreso">Pagada</Etiqueta>
                    ) : (
                      <Etiqueta tono="aviso">En curso</Etiqueta>
                    )}
                  </div>
                </div>
                {info.debito ? (
                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-[12px] bg-campo px-3 py-2 text-[11.5px]">
                    <div>
                      <dt className="text-texto2">Por mes</dt>
                      <dd className="text-[13px] font-bold tabular">{fmtMonto(info.valorCuota, c.moneda)}</dd>
                    </div>
                    <div>
                      <dt className="text-texto2">Desde · hasta</dt>
                      <dd className="text-[13px] font-bold">
                        {fmtMes(info.primera)} · {info.ultima ? fmtMes(info.ultima) : 'sin fin'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-texto2">Cobrados</dt>
                      <dd className="text-[13px] font-bold tabular">{info.pagadas} {info.pagadas === 1 ? 'mes' : 'meses'}</dd>
                    </div>
                  </dl>
                ) : (
                <dl className="mt-3 grid grid-cols-4 gap-2 rounded-[12px] bg-campo px-3 py-2 text-[11.5px]">
                  <div>
                    <dt className="text-texto2">Cuota</dt>
                    <dd className="text-[13px] font-bold tabular">{fmtMonto(info.valorCuota, c.moneda)}</dd>
                  </div>
                  <div>
                    <dt className="text-texto2">Primera · última</dt>
                    <dd className="text-[13px] font-bold">
                      {fmtMes(info.primera)}
                      {info.cuotas > 1 && info.ultima ? ` · ${fmtMes(info.ultima)}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-texto2">Faltan</dt>
                    <dd className="text-[13px] font-bold tabular">
                      {info.faltan} de {info.cuotas}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-texto2">Te falta</dt>
                    <dd className="text-[13px] font-bold tabular">{fmtMonto(info.teFaltaPagar, c.moneda)}</dd>
                  </div>
                </dl>
                )}
              </button>
            </Tarjeta>
          ))}
        </div>
      )}
    </Pantalla>
  );
}
