import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ArrowDown, ArrowLeftRight, ArrowUp, CreditCard, Search, SlidersHorizontal, ListX } from 'lucide-react';
import { useApp } from '../estado';
import { Chip, IconoCirculo, Input, Pantalla, Select, Tarjeta, Vacio, cx } from '../componentes';
import { fmtARS, fmtFechaLarga, fmtMes, fmtMonto } from '../../domain/dinero';
import { mes } from '../../domain/fechas';
import { infoMovimiento } from '../../domain/movimientos';
import { infoTraslado, NOMBRE_CLASE } from '../../domain/traslados';
import { infoCompra } from '../../domain/tarjetas';

type Tipo = 'gasto' | 'ingreso' | 'compra' | 'traslado';

interface Item {
  tipo: Tipo;
  id: string;
  fecha: string;
  titulo: string;
  sub: string;
  monto: string;
  signo: '+' | '−' | '';
  ruta: string;
  cuentas: string[];
  categoria?: string;
  busqueda: string;
  enPesos: number;
}

export function Movimientos() {
  const { calc } = useApp();
  const { ctx } = calc;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [verFiltros, setVerFiltros] = useState(false);
  const filtroMes = params.get('mes') ?? ctx.mesActual;
  const filtroCuenta = params.get('cuenta') ?? '';
  const filtroCat = params.get('categoria') ?? '';
  const filtroTipo = (params.get('tipo') ?? '') as Tipo | '';
  const [texto, setTexto] = useState('');
  const setFiltro = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const items = useMemo(() => {
    const out: Item[] = [];
    const nCat = (id: string) => ctx.categoria.get(id)?.nombre ?? 'Sin categoría';
    const nCta = (id: string | null) => (id ? (ctx.cuenta.get(id)?.nombre ?? '?') : '');
    for (const m of ctx.movimientos) {
      const i = infoMovimiento(m, ctx);
      const cta = ctx.cuenta.get(m.cuenta_id);
      const tipo: Tipo = i.tipo === 'ingreso' ? 'ingreso' : 'gasto';
      out.push({
        tipo, id: m.id, fecha: m.fecha,
        titulo: m.descripcion?.trim() || nCat(m.categoria_id),
        sub: `${m.descripcion?.trim() ? `${nCat(m.categoria_id)} · ` : ''}${nCta(m.cuenta_id)}`,
        monto: fmtMonto(m.monto, cta?.moneda ?? 'ARS'),
        signo: tipo === 'ingreso' ? '+' : '−',
        ruta: `/cargar/movimiento?id=${m.id}`,
        cuentas: [m.cuenta_id], categoria: m.categoria_id,
        busqueda: `${m.descripcion ?? ''} ${nCat(m.categoria_id)} ${nCta(m.cuenta_id)}`.toLowerCase(),
        enPesos: i.enPesos,
      });
    }
    for (const c of ctx.compras) {
      const info = infoCompra(c, ctx.tarjeta.get(c.tarjeta_id), ctx.mesActual);
      const tj = ctx.tarjeta.get(c.tarjeta_id)?.nombre ?? 'Tarjeta';
      out.push({
        tipo: 'compra', id: c.id, fecha: c.fecha,
        titulo: c.descripcion?.trim() || nCat(c.categoria_id),
        sub: info.debito
          ? `${tj} · débito automático${info.estado === 'pagada' ? ' (dado de baja)' : ''} · desde ${fmtMes(info.primera)}`
          : `${tj} · ${info.cuotas === 1 ? '1 pago' : `${info.cuotas} cuotas de ${fmtMonto(info.valorCuota, c.moneda)}`} · desde ${fmtMes(info.primera)}`,
        monto: `${fmtMonto(c.monto_total, c.moneda)}${info.debito ? '/mes' : ''}`, signo: '',
        ruta: `/cargar/compra?id=${c.id}`, cuentas: [], categoria: c.categoria_id,
        busqueda: `${c.descripcion ?? ''} ${nCat(c.categoria_id)} ${tj}`.toLowerCase(),
        enPesos: 0,
      });
    }
    for (const t of ctx.traslados) {
      const i = infoTraslado(t, ctx);
      const desde = ctx.cuenta.get(t.desde_cuenta_id);
      const hacia = t.hacia_tarjeta_id ? (ctx.tarjeta.get(t.hacia_tarjeta_id)?.nombre ?? '?') : nCta(t.hacia_cuenta_id);
      out.push({
        tipo: 'traslado', id: t.id, fecha: t.fecha,
        titulo: t.descripcion?.trim() || NOMBRE_CLASE[i.clase],
        sub: `${nCta(t.desde_cuenta_id)} → ${hacia}`,
        monto: fmtMonto(t.sale, desde?.moneda ?? 'ARS'), signo: '',
        ruta: `/cargar/traslado?id=${t.id}`,
        cuentas: [t.desde_cuenta_id, t.hacia_cuenta_id ?? ''],
        busqueda: `${t.descripcion ?? ''} ${NOMBRE_CLASE[i.clase]} ${nCta(t.desde_cuenta_id)} ${hacia}`.toLowerCase(),
        enPesos: 0,
      });
    }
    return out.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  }, [ctx]);

  const meses = useMemo(() => [...new Set([ctx.mesActual, ...items.map((i) => mes(i.fecha))])].sort().reverse(), [items, ctx.mesActual]);
  const q = texto.trim().toLowerCase();
  const filtrados = items.filter(
    (i) =>
      (!filtroMes || filtroMes === 'todos' || mes(i.fecha) === filtroMes) &&
      (!filtroCuenta || i.cuentas.includes(filtroCuenta)) &&
      (!filtroCat || i.categoria === filtroCat) &&
      (!filtroTipo || i.tipo === filtroTipo) &&
      (!q || i.busqueda.includes(q)),
  );
  const porDia = new Map<string, Item[]>();
  for (const i of filtrados) porDia.set(i.fecha, [...(porDia.get(i.fecha) ?? []), i]);
  const totalGastos = filtrados.filter((i) => i.tipo === 'gasto').reduce((s, i) => s + i.enPesos, 0);
  const totalIngresos = filtrados.filter((i) => i.tipo === 'ingreso').reduce((s, i) => s + i.enPesos, 0);
  const hayFiltros = !!(filtroCuenta || filtroCat || filtroTipo);

  return (
    <Pantalla titulo="Movimientos" volver={false}>
      <div className="sticky top-[calc(60px+env(safe-area-inset-top))] z-10 -mx-4 bg-fondo/95 px-4 pb-3 backdrop-blur">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Buscar</span>
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-texto2" aria-hidden />
            <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar" className="!pl-10" type="search" />
          </label>
          <Select aria-label="Mes" value={filtroMes} onChange={(e) => setFiltro('mes', e.target.value)} className="!w-[132px]">
            {meses.map((m) => (
              <option key={m} value={m}>
                {fmtMes(m)}
              </option>
            ))}
            <option value="todos">Todos</option>
          </Select>
          <button
            type="button"
            onClick={() => setVerFiltros((v) => !v)}
            aria-expanded={verFiltros}
            aria-label="Filtros"
            className={cx('grid size-[50px] shrink-0 place-items-center rounded-[14px] border', hayFiltros ? 'border-primario bg-primario text-white' : 'border-borde-campo bg-campo')}
          >
            <SlidersHorizontal size={19} aria-hidden />
          </button>
        </div>
        {verFiltros && (
          <div className="mt-2 flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              {([['', 'Todo'], ['gasto', 'Gastos'], ['ingreso', 'Ingresos'], ['compra', 'Tarjeta'], ['traslado', 'Traslados']] as const).map(([v, t]) => (
                <Chip key={v} activo={filtroTipo === v} onClick={() => setFiltro('tipo', v)}>
                  {t}
                </Chip>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select aria-label="Cuenta" value={filtroCuenta} onChange={(e) => setFiltro('cuenta', e.target.value)}>
                <option value="">Todas las cuentas</option>
                {ctx.cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </Select>
              <Select aria-label="Categoría" value={filtroCat} onChange={(e) => setFiltro('categoria', e.target.value)}>
                <option value="">Todas las categorías</option>
                {ctx.categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        )}
      </div>

      {filtrados.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-[14px] bg-ingreso-suave px-3.5 py-2.5">
            <p className="text-[12.5px] font-semibold text-ingreso">Ingresos</p>
            <p className="text-[16px] font-bold tabular">{fmtARS(totalIngresos)}</p>
          </div>
          <div className="rounded-[14px] bg-gasto-suave px-3.5 py-2.5">
            <p className="text-[12.5px] font-semibold text-gasto">Gastos (sin tarjeta)</p>
            <p className="text-[16px] font-bold tabular">{fmtARS(totalGastos)}</p>
          </div>
        </div>
      )}

      {filtrados.length === 0 ? (
        <Vacio icono={<ListX size={36} />} titulo="No hay nada para mostrar" texto={items.length ? 'Probá cambiar el mes o los filtros.' : 'Tocá el + para cargar tu primer gasto.'} />
      ) : (
        <div className="flex flex-col gap-4">
          {[...porDia].map(([dia, xs]) => (
            <section key={dia}>
              <h2 className="mb-1.5 px-1 text-[13px] font-semibold text-texto2">{fmtFechaLarga(dia)}</h2>
              <Tarjeta as="div" className="!py-1.5">
                <ul className="divide-y divide-borde">
                  {xs.map((i) => (
                    <li key={i.tipo + i.id}>
                      <button type="button" onClick={() => navigate(i.ruta)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:opacity-70">
                        <IconoTipo tipo={i.tipo} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold">{i.titulo}</span>
                          <span className="block truncate text-[12.5px] font-medium text-texto2">{i.sub}</span>
                        </span>
                        <span className={cx('shrink-0 text-[15px] font-bold tabular', i.tipo === 'ingreso' && 'text-ingreso', i.tipo === 'gasto' && 'text-gasto')}>
                          {i.signo && `${i.signo} `}
                          {i.monto}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Tarjeta>
            </section>
          ))}
        </div>
      )}
    </Pantalla>
  );
}

function IconoTipo({ tipo }: { tipo: Tipo }) {
  if (tipo === 'ingreso')
    return (
      <IconoCirculo tono="ingreso">
        <ArrowUp size={19} />
      </IconoCirculo>
    );
  if (tipo === 'gasto')
    return (
      <IconoCirculo tono="gasto">
        <ArrowDown size={19} />
      </IconoCirculo>
    );
  if (tipo === 'compra')
    return (
      <IconoCirculo tono="info">
        <CreditCard size={19} />
      </IconoCirculo>
    );
  return (
    <IconoCirculo tono="traslado">
      <ArrowLeftRight size={19} />
    </IconoCirculo>
  );
}
