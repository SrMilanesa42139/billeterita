import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, BellOff, Check, Plus, Repeat } from 'lucide-react';
import { useApp, useAvisar } from '../estado';
import { Aviso, Boton, BotonIcono, Etiqueta, IconoCirculo, Pantalla, Tarjeta, Vacio, cx } from '../componentes';
import { HojaDebitado } from '../HojaDebitado';
import { fmtDiaMes, fmtMes, fmtMesLargo, fmtMonto } from '../../domain/dinero';
import { debitosDelMes, type EstadoDebito } from '../../domain/debitos';
import { activarPush, desactivarPush, estadoPush, probarPush, type EstadoPush } from '../../data/push';
import type { DebitoCuenta } from '../../domain/tipos';

const TEXTO_CUANDO: Record<EstadoDebito['cuando'], string> = {
  pagado: 'Debitado',
  vencido: 'Pasó la fecha',
  hoy: 'Hoy',
  manana: 'Mañana',
  proximo: '',
  sin_fecha: 'Sin fecha',
};

/** Fila de un débito con su estado del mes y el botón «Debitado». */
export function FilaDebito({ e, onDebitar, onEditar }: { e: EstadoDebito; onDebitar: () => void; onEditar?: () => void }) {
  const { calc } = useApp();
  const cta = calc.ctx.cuenta.get(e.debito.cuenta_id);
  const tono = e.cuando === 'pagado' ? 'ingreso' : e.cuando === 'hoy' || e.cuando === 'vencido' ? 'gasto' : e.cuando === 'manana' ? 'aviso' : 'neutro';
  return (
    <div className="flex items-center gap-3 py-2.5">
      <button type="button" onClick={onEditar} disabled={!onEditar} className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
        <IconoCirculo tono="traslado">
          <Repeat size={19} />
        </IconoCirculo>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{e.debito.descripcion}</span>
          <span className="block truncate text-[12.5px] font-medium text-texto2">
            {fmtMonto(e.pagado ? e.debitado : e.debito.monto, cta?.moneda ?? 'ARS')} · {cta?.nombre ?? '?'}
            {e.fecha ? ` · ${fmtDiaMes(e.fecha)}` : ''}
          </span>
        </span>
      </button>
      {e.pagado ? (
        <Etiqueta tono="ingreso">
          <Check size={12} aria-hidden /> Debitado
        </Etiqueta>
      ) : (
        <div className="flex shrink-0 flex-col items-end gap-1">
          {TEXTO_CUANDO[e.cuando] && <Etiqueta tono={tono}>{TEXTO_CUANDO[e.cuando]}</Etiqueta>}
          <button type="button" onClick={onDebitar} className="min-h-9 rounded-full border border-primario px-3.5 text-[13px] font-bold text-primario active:bg-info-suave">
            Debitado
          </button>
        </div>
      )}
    </div>
  );
}

/** Tarjeta de Inicio: los débitos de cuenta que faltan confirmar este mes (resalta hoy y mañana). */
export function TarjetaDebitosInicio() {
  const { calc } = useApp();
  const navigate = useNavigate();
  const [debitar, setDebitar] = useState<DebitoCuenta | null>(null);
  const estados = debitosDelMes(calc.ctx);
  const pendientes = estados.filter((e) => !e.pagado);
  if (!estados.length) return null;
  const urgentes = pendientes.filter((e) => e.cuando === 'hoy' || e.cuando === 'manana' || e.cuando === 'vencido');
  return (
    <Tarjeta
      titulo={`Débitos de ${fmtMesLargo(calc.ctx.mesActual, true).toLowerCase()}`}
      accion={
        <button type="button" onClick={() => navigate('/debitos')} className="min-h-11 text-[14px] font-semibold text-primario">
          Ver todos
        </button>
      }
    >
      {pendientes.length === 0 ? (
        <p className="flex items-center gap-2 text-[14px] font-semibold text-ingreso">
          <Check size={16} aria-hidden /> Todos debitados este mes.
        </p>
      ) : (
        <>
          {urgentes.length > 0 && (
            <Aviso tono={urgentes.some((u) => u.cuando !== 'manana') ? 'gasto' : 'aviso'} className="mb-2">
              {urgentes.map((u) => `${TEXTO_CUANDO[u.cuando]}: ${u.debito.descripcion}`).join(' · ')}
            </Aviso>
          )}
          <div className="flex flex-col divide-y divide-borde">
            {pendientes.slice(0, 4).map((e) => (
              <FilaDebito key={e.debito.id} e={e} onDebitar={() => setDebitar(e.debito)} />
            ))}
          </div>
          {pendientes.length > 4 && <p className="mt-1 text-[12.5px] text-texto2">y {pendientes.length - 4} más…</p>}
        </>
      )}
      {debitar && <HojaDebitado debito={debitar} onCerrar={() => setDebitar(null)} />}
    </Tarjeta>
  );
}

export function DebitosPantalla() {
  const { calc } = useApp();
  const { ctx } = calc;
  const navigate = useNavigate();
  const [debitar, setDebitar] = useState<DebitoCuenta | null>(null);
  const estados = debitosDelMes(ctx);
  const activos = new Set(estados.map((e) => e.debito.id));
  const otros = ctx.debitos.filter((d) => !activos.has(d.id));
  const nuevo = () => navigate('/cargar/debito');
  return (
    <Pantalla
      titulo="Débitos automáticos"
      accion={
        <BotonIcono etiqueta="Nuevo débito automático" onClick={nuevo} className="!bg-primario !text-white">
          <Plus size={22} aria-hidden />
        </BotonIcono>
      }
    >
      <div className="flex flex-col gap-[14px]">
        <PanelNotificaciones />
        {ctx.debitos.length === 0 ? (
          <Vacio icono={<Repeat size={36} />} titulo="Sin débitos automáticos" texto="Cargá lo que el banco te debita solo de una cuenta todos los meses: luz, gas, seguro, prepaga…">
            <Boton className="mt-2 px-6" onClick={nuevo}>
              Agregar un débito
            </Boton>
          </Vacio>
        ) : (
          <>
            {estados.length > 0 && (
              <Tarjeta titulo={`Este mes (${fmtMes(ctx.mesActual)})`}>
                <div className="flex flex-col divide-y divide-borde">
                  {estados.map((e) => (
                    <FilaDebito key={e.debito.id} e={e} onDebitar={() => setDebitar(e.debito)} onEditar={() => navigate(`/cargar/debito?id=${e.debito.id}`)} />
                  ))}
                </div>
                <p className="mt-2 text-[12.5px] text-texto2">Tocá «Debitado» cuando el banco te cobre: recién ahí se descuenta de la cuenta.</p>
              </Tarjeta>
            )}
            {otros.length > 0 && (
              <Tarjeta titulo="Terminados o que todavía no empiezan">
                <div className="flex flex-col divide-y divide-borde">
                  {otros.map((d) => (
                    <button key={d.id} type="button" onClick={() => navigate(`/cargar/debito?id=${d.id}`)} className="flex min-h-12 items-center justify-between py-2 text-left">
                      <span className="text-[15px] font-semibold">{d.descripcion}</span>
                      <span className="text-[12.5px] text-texto2">
                        {fmtMes(d.desde)}
                        {d.fin ? ` → ${fmtMes(d.fin)}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </Tarjeta>
            )}
          </>
        )}
      </div>
      {debitar && <HojaDebitado debito={debitar} onCerrar={() => setDebitar(null)} />}
    </Pantalla>
  );
}

/** Activar o desactivar las notificaciones de débitos en este dispositivo. */
export function PanelNotificaciones() {
  const avisar = useAvisar();
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const refrescar = () => void estadoPush().then(setEstado);
  useEffect(refrescar, []);
  if (!estado || estado === 'sin_configurar') return null;

  async function hacer(f: () => Promise<void>, ok: string) {
    setTrabajando(true);
    try {
      await f();
      avisar({ texto: ok });
    } catch (e) {
      avisar({ texto: e instanceof Error ? e.message : String(e), tono: 'error' });
    }
    setTrabajando(false);
    refrescar();
  }

  return (
    <Tarjeta as="div">
      <div className="flex items-start gap-3">
        <IconoCirculo tono={estado === 'activo' ? 'ingreso' : 'info'}>{estado === 'activo' ? <Bell size={19} /> : <BellOff size={19} />}</IconoCirculo>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold">Avisos de débitos</p>
          <p className={cx('text-[13px]', estado === 'bloqueado' ? 'text-gasto' : 'text-texto2')}>
            {
              {
                activo: 'Activados en este dispositivo: te avisa el día anterior y el día del débito.',
                inactivo: 'Te avisa el día anterior y el día del débito, aunque la app esté cerrada.',
                instalar: 'En el iPhone, abrí la app desde el ícono de la pantalla de inicio para activarlos.',
                bloqueado: 'Están bloqueados. Activalos en Ajustes del iPhone → Notificaciones → Billeterita.',
                no_soportado: 'Este navegador no permite notificaciones.',
              }[estado]
            }
          </p>
        </div>
      </div>
      {estado === 'inactivo' && (
        <Boton className="mt-3 w-full" disabled={trabajando} onClick={() => void hacer(activarPush, 'Avisos activados')}>
          Activar avisos
        </Boton>
      )}
      {estado === 'activo' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Boton variante="secundario" disabled={trabajando} onClick={() => void hacer(probarPush, 'Te mandé una notificación de prueba')}>
            Probar
          </Boton>
          <Boton variante="secundario" disabled={trabajando} onClick={() => void hacer(desactivarPush, 'Avisos desactivados')}>
            Desactivar
          </Boton>
        </div>
      )}
    </Tarjeta>
  );
}
