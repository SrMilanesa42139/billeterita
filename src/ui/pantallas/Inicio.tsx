import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowDown, ArrowUp, Banknote, Check, CircleAlert, Cloud, CloudOff, CreditCard, DollarSign, Landmark, RefreshCw, Smartphone, TriangleAlert,
} from 'lucide-react';
import { useApp, useAvisar, useSync } from '../estado';
import { TarjetaCotizaciones } from '../Cotizaciones';
import { Barra, Etiqueta, Fila, IconoCirculo, Link_, Tarjeta, cx } from '../componentes';
import { fmtARS, fmtDiaMes, fmtFechaLarga, fmtMes, fmtMesLargo, fmtMonto, fmtUSD } from '../../domain/dinero';
import { NOMBRE_ESTADO, type InfoMeta } from '../../domain/metas';
import { db } from '../../data/db';
import { actualizarDolar, haceCuanto, TIPOS_DOLAR, type UltimoDolar } from '../../data/dolarApi';
import { sincronizar } from '../../data/sync';
import type { Cuenta } from '../../domain/tipos';
import type { SaldoCuenta } from '../../domain/saldos';
import { HojaCuotaDebitada } from '../HojaCuotaDebitada';
import { TarjetaDebitosInicio } from './Debitos';

export function Inicio() {
  const { calc, datos, hoy } = useApp();
  const navigate = useNavigate();
  const { saldos, ctx, resumen, tarjetasMes, proyeccion, metas } = calc;
  const mesActual = resumen.find((m) => m.enCurso);
  const nombre = datos.ajustes?.nombre?.trim();
  const refrescar = useRefrescar();
  const tirar = useTirarParaActualizar(refrescar);
  const cuentasConSaldo = saldos.cuentas.filter((s) => !s.cuenta.archivada || s.saldo !== 0);
  const diaADia = cuentasConSaldo.filter((s) => s.cuenta.tipo === 'dia_a_dia');
  const cuotasProx = proyeccion.totalCuotas[0] ?? 0;
  const pctGastado = mesActual && mesActual.ingresos > 0 ? mesActual.gastos / mesActual.ingresos : mesActual?.gastos ? 1 : 0;
  const [pagar, setPagar] = useState<string | null>(null);
  const tarjetaAPagar = pagar ? ctx.tarjeta.get(pagar) : undefined;

  return (
    <div className="pb-[calc(110px+env(safe-area-inset-bottom))]" onTouchStart={tirar.onTouchStart} onTouchMove={tirar.onTouchMove} onTouchEnd={tirar.onTouchEnd}>
      {tirar.distancia > 0 && (
        <div className="fixed inset-x-0 top-[calc(8px+env(safe-area-inset-top))] z-30 flex justify-center" aria-hidden>
          <div className="grid size-9 place-items-center rounded-full bg-superficie text-primario shadow-tarjeta" style={{ opacity: Math.min(1, tirar.distancia / 70) }}>
            <RefreshCw size={18} className={tirar.actualizando ? 'animate-spin' : ''} style={{ transform: `rotate(${tirar.distancia * 3}deg)` }} />
          </div>
        </div>
      )}
      <header className="bg-encabezado px-4 pb-[88px] pt-[calc(env(safe-area-inset-top)+28px)] text-white md:pt-10">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-full bg-white/20 text-[15px] font-bold" aria-hidden>
              {(nombre?.[0] ?? '$').toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-bold">{nombre ? `Hola, ${nombre}` : 'Hola'}</p>
              <p className="text-[12.5px] text-sobre-primario">{fmtFechaLarga(hoy)}</p>
            </div>
            <EstadoSync />
          </div>
          <PlataTotal />
          <ChipDolar />
        </div>
      </header>

      <div className="mx-auto -mt-16 grid max-w-5xl grid-cols-1 gap-[14px] px-4 md:grid-cols-2 md:items-start">
        <div className="flex flex-col gap-[14px]">
          {!ctx.hayDolar && (
            <Tarjeta as="div" className="!p-0">
              <button type="button" onClick={() => navigate('/configuracion#dolar')} className="flex w-full items-center gap-3 rounded-[20px] bg-aviso-suave p-4 text-left text-aviso">
                <TriangleAlert size={20} aria-hidden />
                <span className="flex-1 text-[14.5px] font-bold">Cargá el dólar del mes</span>
              </button>
            </Tarjeta>
          )}

          {/* Mes en curso */}
          <Tarjeta
            titulo={
              <span className="flex items-center gap-2">
                {fmtMesLargo(ctx.mesActual, true)} <Etiqueta tono="aviso">En curso</Etiqueta>
              </span>
            }
            accion={<Link_ onClick={() => navigate('/resumen')}>Ver resumen</Link_>}
          >
            {mesActual ? (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[14px] bg-ingreso-suave p-3">
                    <p className="flex items-center gap-1 text-[13px] font-semibold text-ingreso">
                      <ArrowUp size={15} aria-hidden /> Ingresos
                    </p>
                    <p className="mt-1 text-[19px] font-bold tabular">{fmtARS(mesActual.ingresos)}</p>
                  </div>
                  <div className="rounded-[14px] bg-gasto-suave p-3">
                    <p className="flex items-center gap-1 text-[13px] font-semibold text-gasto">
                      <ArrowDown size={15} aria-hidden /> Gastos
                    </p>
                    <p className="mt-1 text-[19px] font-bold tabular">{fmtARS(mesActual.gastos)}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <Barra valor={pctGastado} tono={pctGastado >= 1 && mesActual.gastos > 0 ? 'gasto' : 'primario'} etiqueta="Porcentaje de los ingresos que ya se gastó" />
                  <p className="mt-2 text-[12.5px] font-medium text-texto2">
                    {mesActual.ingresos > 0 ? `Gastaste el ${Math.round(pctGastado * 100)}% de lo que entró este mes` : 'Todavía no cargaste ingresos este mes'}
                  </p>
                </div>
                <div className="mt-3 flex items-end justify-between border-t border-borde pt-3">
                  <div>
                    <p className="text-[13px] font-medium text-texto2">Te sobró</p>
                    <p className={cx('text-[24px] font-extrabold tabular', mesActual.teSobro >= 0 ? 'text-ingreso' : 'text-gasto')}>{fmtARS(mesActual.teSobro)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-medium text-texto2">Pasaste a ahorro</p>
                    <p className="text-[16px] font-bold tabular">{fmtARS(mesActual.ahorroNeto)}</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-[14px] text-texto2">Empezás a registrar en {fmtMesLargo(ctx.mesInicio)}. Hasta entonces, los saldos son los iniciales.</p>
            )}
          </Tarjeta>

          <TarjetaDebitosInicio />

          {/* Tarjetas */}
          {tarjetasMes.length > 0 && (
            <Tarjeta titulo="Tarjetas" accion={<span className="text-[13px] font-medium text-texto2">Resumen de {fmtMesLargo(ctx.mesActual, true).toLowerCase()}</span>}>
              <div className="flex flex-col">
                {tarjetasMes.map((t, i) => (
                  <div key={t.tarjeta.id}>
                    <Fila
                      onClick={() => navigate(`/tarjetas?tarjeta=${t.tarjeta.id}`)}
                      icono={
                        <IconoCirculo tono={i % 2 ? 'aviso' : 'info'}>
                          <CreditCard size={20} />
                        </IconoCirculo>
                      }
                      titulo={t.tarjeta.nombre}
                      sub={
                        t.saldoAnterior > 0
                          ? `Saldo anterior ${fmtARS(t.saldoAnterior)}`
                          : t.ultimoPago
                            ? `Pagaste el ${fmtDiaMes(t.ultimoPago)}`
                            : t.cuotas
                              ? 'Sin pagos este mes'
                              : 'Sin cuotas este mes'
                      }
                      derecha={fmtARS(t.cuotas + Math.max(0, t.saldoAnterior))}
                      derechaSub={
                        t.cuotas === 0 && t.falta === 0 ? undefined : t.falta === 0 ? (
                          <Etiqueta tono="ingreso">
                            <Check size={12} aria-hidden /> Pagado
                          </Etiqueta>
                        ) : (
                          <Etiqueta tono="aviso">Falta {fmtARS(t.falta)}</Etiqueta>
                        )
                      }
                    />
                    {t.falta > 0 && (
                      <div className="-mt-1 mb-1 flex justify-end">
                        <button type="button" onClick={() => setPagar(t.tarjeta.id)} className="min-h-9 rounded-full bg-primario px-3.5 text-[13px] font-bold text-white active:scale-95">
                          Cuota debitada
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {cuotasProx > 0 && (
                <div className="mt-2 flex items-center gap-2.5 rounded-[14px] bg-info-suave px-3.5 py-3 text-[13.5px] text-info">
                  <CircleAlert size={18} aria-hidden className="shrink-0" />
                  <span>
                    En {fmtMesLargo(proyeccion.meses[0], true).toLowerCase()} ya debés <b className="tabular">{fmtARS(cuotasProx)}</b> en cuotas
                  </span>
                </div>
              )}
            </Tarjeta>
          )}
        </div>

        <div className="flex flex-col gap-[14px]">
          {/* Tus cuentas */}
          <Tarjeta titulo="Tus cuentas" accion={<Link_ onClick={() => navigate('/saldos')}>Ver saldos</Link_>}>
            <div className="flex flex-col divide-y divide-borde">
              {diaADia.map((s) => (
                <Fila
                  key={s.cuenta.id}
                  icono={<IconoCuenta cuenta={s.cuenta} />}
                  titulo={s.cuenta.nombre}
                  sub={subCuenta(s)}
                  derecha={<span className={s.saldo < 0 ? 'text-gasto' : undefined}>{fmtMonto(s.saldo, s.cuenta.moneda)}</span>}
                  derechaSub={s.descubiertoUsado > 0 ? <Etiqueta tono={s.excedido ? 'gasto' : 'aviso'}>{s.excedido ? (s.limiteDescubierto ? 'Pasado del límite' : 'Sin descubierto') : 'En descubierto'}</Etiqueta> : undefined}
                />
              ))}
              <Fila
                onClick={() => navigate('/saldos')}
                icono={
                  <IconoCirculo tono="aviso">
                    <DollarSign size={20} />
                  </IconoCirculo>
                }
                titulo="Ahorros"
                sub={nombresAhorro(saldos.cuentas.filter((s) => s.cuenta.tipo === 'ahorro').map((s) => s.cuenta.nombre))}
                derecha={fmtARS(saldos.ahorros.pesos)}
                derechaSub={saldos.ahorros.dolares != null ? fmtUSD(saldos.ahorros.dolares) : undefined}
              />
            </div>
          </Tarjeta>

          {/* Metas */}
          <Tarjeta titulo="Metas" accion={<Link_ onClick={() => navigate('/metas')}>{metas.length ? 'Ver todas' : 'Crear una'}</Link_>}>
            {metas.length ? (
              <div className="flex flex-col gap-4">
                {metas.slice(0, 2).map((m) => (
                  <MetaCorta key={m.meta.id} m={m} />
                ))}
              </div>
            ) : (
              <p className="text-[14px] text-texto2">Poné un objetivo de ahorro (un viaje, un fondo de emergencia…) y mirá si llegás.</p>
            )}
          </Tarjeta>

          <TarjetaCotizaciones />
        </div>
      </div>
      {tarjetaAPagar && <HojaCuotaDebitada tarjeta={tarjetaAPagar} onCerrar={() => setPagar(null)} />}
    </div>
  );
}

/** Subtítulo de la cuenta: tipo y, si usa descubierto, cuánto de cuánto. */
function subCuenta(s: SaldoCuenta): string {
  const base = `${s.cuenta.moneda === 'USD' ? 'Dólares' : 'Pesos'} · día a día`;
  if (s.descubiertoUsado > 0 && s.limiteDescubierto) return `Descubierto: ${fmtMonto(s.descubiertoUsado, s.cuenta.moneda)} de ${fmtMonto(s.limiteDescubierto, s.cuenta.moneda)}`;
  return base;
}

function nombresAhorro(nombres: string[]): string {
  if (!nombres.length) return 'Sin cuentas de ahorro';
  const cortos = nombres.map((n) => n.replace(/\s*\(.*\)/, '').replace(/ \/.*$/, ''));
  return cortos.length > 3 ? `${cortos.slice(0, 2).join(', ')} y más` : cortos.join(', ');
}

export function IconoCuenta({ cuenta }: { cuenta: Cuenta }) {
  const n = cuenta.nombre.toLowerCase();
  if (cuenta.moneda === 'USD')
    return (
      <IconoCirculo tono="aviso">
        <span className="text-[11px] font-extrabold">US$</span>
      </IconoCirculo>
    );
  if (/efectivo/.test(n))
    return (
      <IconoCirculo tono="ingreso">
        <Banknote size={20} />
      </IconoCirculo>
    );
  if (/mercado|pago|uala|ualá|naranja x|brubank|billetera|app/.test(n))
    return (
      <IconoCirculo tono="info">
        <Smartphone size={20} />
      </IconoCirculo>
    );
  return (
    <IconoCirculo tono="info">
      <Landmark size={20} />
    </IconoCirculo>
  );
}

export function MetaCorta({ m }: { m: InfoMeta }) {
  const tono = m.estado === 'vas_bien' || m.estado === 'cumplida' ? 'ingreso' : m.estado === 'vencida' ? 'gasto' : 'aviso';
  const dato =
    m.estado === 'vas_atrasado' && m.necesitasPorMes != null
      ? `Necesitás ${fmtMonto(m.necesitasPorMes, m.meta.moneda)}/mes`
      : `${Math.round(m.avance * 100)}%${m.meta.fecha_limite ? ` · ${fmtMesLargo(`${m.meta.fecha_limite.slice(0, 7)}-01`)}` : ''}`;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="truncate text-[15px] font-semibold">{m.meta.nombre}</span>
        <Etiqueta tono={tono}>{NOMBRE_ESTADO[m.estado]}</Etiqueta>
      </div>
      <Barra valor={m.avance} etiqueta={`Avance de ${m.meta.nombre}`} />
      <div className="mt-1.5 flex justify-between gap-2 text-[12.5px] font-medium text-texto2">
        <span className="tabular">
          {fmtMonto(m.yaTenes, m.meta.moneda)} de {fmtMonto(m.meta.objetivo, m.meta.moneda)}
        </span>
        <span className="text-right">{dato}</span>
      </div>
    </div>
  );
}

type VistaPlata = 'total' | 'dia_a_dia' | 'ahorro';
const VISTAS: { valor: VistaPlata; texto: string; titulo: string }[] = [
  { valor: 'total', texto: 'Total', titulo: 'Tu plata total' },
  { valor: 'dia_a_dia', texto: 'Día a día', titulo: 'Tu plata del día a día' },
  { valor: 'ahorro', texto: 'Ahorros', titulo: 'Tus ahorros' },
];
const CLAVE_VISTA = 'billeterita-vista-plata';

/** Plata total, del día a día o de ahorros (se recuerda la última elegida). */
function PlataTotal() {
  const { calc } = useApp();
  const { saldos, ctx } = calc;
  const [vista, setVista] = useState<VistaPlata>(() => {
    const v = localStorage.getItem(CLAVE_VISTA);
    return v === 'dia_a_dia' || v === 'ahorro' ? v : 'total';
  });
  const elegir = (v: VistaPlata) => {
    setVista(v);
    localStorage.setItem(CLAVE_VISTA, v);
  };
  const t = vista === 'total' ? saldos.total : vista === 'dia_a_dia' ? saldos.diaADia : saldos.ahorros;
  const cuentas = ctx.cuentas.filter((c) => !c.archivada && (vista === 'total' || c.tipo === vista)).length;
  const titulo = VISTAS.find((x) => x.valor === vista)!.titulo;
  return (
    <div className="mt-5">
      <div role="radiogroup" aria-label="Qué plata ver" className="inline-flex rounded-full bg-white/15 p-1">
        {VISTAS.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={vista === o.valor}
            onClick={() => elegir(o.valor)}
            className={cx(
              'min-h-9 rounded-full px-3.5 text-[13px] font-bold transition',
              vista === o.valor ? 'bg-white text-primario shadow-sm' : 'text-sobre-primario active:bg-white/10',
            )}
          >
            {o.texto}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-sobre-primario">{titulo}</p>
      <p className="text-[40px] font-extrabold leading-tight tracking-[-0.02em] tabular" aria-live="polite">
        {fmtARS(t.pesos)}
      </p>
      <p className="text-[14px] text-sobre-primario">
        {t.dolares != null ? fmtUSD(t.dolares) : 'US$ —'} · en {cuentas} {cuentas === 1 ? 'cuenta' : 'cuentas'}
      </p>
      {t.descubiertoPesos > 0 && <p className="mt-0.5 text-[13px] text-sobre-primario">Ya descuenta {fmtARS(t.descubiertoPesos)} de descubierto</p>}
    </div>
  );
}

function EstadoSync() {
  const s = useSync();
  const navigate = useNavigate();
  let texto = 'Al día';
  let icono = <Cloud size={15} aria-hidden />;
  if (s.estado === 'local') texto = 'Modo local';
  else if (!s.online || s.estado === 'sin_conexion') {
    texto = s.pendientes ? `Sin conexión · ${s.pendientes}` : 'Sin conexión';
    icono = <CloudOff size={15} aria-hidden />;
  } else if (s.estado === 'sincronizando') {
    texto = 'Sincronizando';
    icono = <RefreshCw size={15} className="animate-spin" aria-hidden />;
  } else if (s.estado === 'error') {
    texto = 'Error al sincronizar';
    icono = <TriangleAlert size={15} aria-hidden />;
  } else if (s.pendientes) texto = `${s.pendientes} ${s.pendientes === 1 ? 'cambio pendiente' : 'cambios pendientes'}`;
  return (
    <button type="button" onClick={() => navigate('/cuenta')} className="flex min-h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[12.5px] font-semibold" aria-label={`Sincronización: ${texto}`}>
      {icono}
      {texto}
    </button>
  );
}

function ChipDolar() {
  const { calc, datos } = useApp();
  const ultimo = useLiveQuery(() => db.meta.get('dolar').then((m) => m?.valor as UltimoDolar | undefined), []);
  const [buscando, setBuscando] = useState(false);
  const avisar = useAvisar();
  const navigate = useNavigate();
  const auto = datos.ajustes?.dolar_auto ?? true;
  const tipo = datos.ajustes?.tipo_dolar ?? 'bolsa';
  const delMes = calc.ctx.dolares.find((d) => d.mes === calc.ctx.mesActual);
  const conError = auto && !!ultimo?.error;
  const [, setTic] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTic((x) => x + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  async function tocar() {
    if (!auto) {
      navigate('/configuracion#dolar');
      return;
    }
    setBuscando(true);
    const r = await actualizarDolar(tipo, true);
    setBuscando(false);
    avisar(r?.error ? { texto: 'No pude actualizar el dólar. Probá más tarde.', tono: 'error' } : { texto: `Dólar actualizado: ${fmtARS(r?.valor ?? 0)}` });
  }

  const valor = calc.ctx.dolarHoy;
  const detalle = auto
    ? delMes?.fuente === 'manual'
      ? 'cargado a mano'
      : haceCuanto(ultimo?.consultado)
    : delMes
      ? `de ${fmtMes(delMes.mes)}`
      : 'del último mes cargado';
  return (
    <button
      type="button"
      onClick={tocar}
      className={cx(
        'mt-4 flex min-h-11 items-center gap-2 rounded-full px-4 text-[13.5px] font-bold shadow-sm',
        conError || !valor ? 'bg-aviso-suave text-aviso' : 'bg-white text-primario',
      )}
      aria-label={`Dólar ${TIPOS_DOLAR[tipo] ?? ''} ${fmtARS(valor)}. ${auto ? 'Tocá para actualizar ahora' : 'Tocá para cargarlo'}`}
    >
      <DollarSign size={16} aria-hidden />
      <span>
        Dólar {auto ? (TIPOS_DOLAR[tipo] ?? tipo) : ''} {valor ? fmtARS(valor) : '—'}
      </span>
      <span className={cx('font-medium', conError || !valor ? '' : 'text-texto2')}>· {conError ? 'no se pudo actualizar' : detalle}</span>
      {auto && <RefreshCw size={15} aria-hidden className={buscando ? 'animate-spin' : ''} />}
    </button>
  );
}

/** Sincronizar y actualizar el dólar. */
function useRefrescar() {
  const { datos } = useApp();
  return async () => {
    const tareas: Promise<unknown>[] = [sincronizar()];
    if (datos.ajustes?.dolar_auto ?? true) tareas.push(actualizarDolar(datos.ajustes?.tipo_dolar ?? 'bolsa', true));
    await Promise.allSettled(tareas);
  };
}

/** Tirar hacia abajo = sincronizar y actualizar el dólar. */
function useTirarParaActualizar(accion: () => Promise<void>) {
  const inicio = useRef<number | null>(null);
  const [distancia, setDistancia] = useState(0);
  const [actualizando, setActualizando] = useState(false);
  return {
    distancia: actualizando ? 70 : distancia,
    actualizando,
    onTouchStart: (e: TouchEvent) => {
      inicio.current = window.scrollY <= 0 ? e.touches[0].clientY : null;
    },
    onTouchMove: (e: TouchEvent) => {
      if (inicio.current == null) return;
      const d = e.touches[0].clientY - inicio.current;
      setDistancia(d > 0 ? Math.min(110, d * 0.5) : 0);
    },
    onTouchEnd: async () => {
      if (distancia >= 65 && !actualizando) {
        setActualizando(true);
        await accion();
        setActualizando(false);
      }
      inicio.current = null;
      setDistancia(0);
    },
  };
}
