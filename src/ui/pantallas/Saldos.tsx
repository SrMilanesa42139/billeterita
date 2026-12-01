import { useNavigate } from 'react-router';
import { Check, CreditCard } from 'lucide-react';
import { useApp } from '../estado';
import { Barra, Etiqueta, Fila, IconoCirculo, Pantalla, Tarjeta } from '../componentes';
import { IconoCuenta } from './Inicio';
import { fmtARS, fmtDiaMes, fmtMesLargo, fmtMonto, fmtUSD } from '../../domain/dinero';
import type { SaldoCuenta } from '../../domain/saldos';

export function SaldosPantalla() {
  const { calc } = useApp();
  const { saldos, ctx, tarjetasMes } = calc;
  const navigate = useNavigate();
  const grupo = (titulo: string, xs: SaldoCuenta[], total: typeof saldos.diaADia) => (
    <Tarjeta titulo={titulo} accion={<span className="text-right text-[15px] font-bold tabular">{fmtARS(total.pesos)}</span>}>
      <div className="flex flex-col divide-y divide-borde">
        {xs.map((s) => (
          <button key={s.cuenta.id} type="button" onClick={() => navigate(`/movimientos?cuenta=${s.cuenta.id}&mes=todos`)} className="py-3 text-left active:opacity-70">
            <div className="flex items-center gap-3">
              <IconoCuenta cuenta={s.cuenta} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">
                  {s.cuenta.nombre} {s.cuenta.archivada && <Etiqueta>Archivada</Etiqueta>}
                </p>
                <p className="text-[12.5px] text-texto2">
                  {s.cuenta.moneda === 'USD' ? 'Dólares' : 'Pesos'}
                  {s.limiteDescubierto ? ` · descubierto de ${fmtMonto(s.limiteDescubierto, s.cuenta.moneda)}` : ''}
                </p>
              </div>
              <div className="text-right">
                <p className={`text-[16px] font-bold tabular ${s.saldo < 0 ? 'text-gasto' : ''}`}>{fmtMonto(s.saldo, s.cuenta.moneda)}</p>
                <p className="text-[12px] text-texto2 tabular">
                  {s.cuenta.moneda === 'USD' ? fmtARS(s.enPesos) : s.enDolares != null ? fmtUSD(s.enDolares) : ''}
                </p>
              </div>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 rounded-[12px] bg-campo px-3 py-2 text-[12px]">
              <div>
                <dt className="text-texto2">Al empezar</dt>
                <dd className="font-semibold tabular">{fmtMonto(s.inicial, s.cuenta.moneda)}</dd>
              </div>
              <div>
                <dt className="text-texto2">Entró</dt>
                <dd className="font-semibold text-ingreso tabular">{fmtMonto(s.entro, s.cuenta.moneda)}</dd>
              </div>
              <div>
                <dt className="text-texto2">Salió</dt>
                <dd className="font-semibold text-gasto tabular">{fmtMonto(s.salio, s.cuenta.moneda)}</dd>
              </div>
            </dl>
            <EstadoDescubierto s={s} />
          </button>
        ))}
      </div>
    </Tarjeta>
  );
  return (
    <Pantalla titulo="Saldos" ancho="ancho">
      <div className="grid grid-cols-1 gap-[14px] md:grid-cols-2 md:items-start">
        <div className="flex flex-col gap-[14px]">
          <Tarjeta as="div" className="bg-encabezado text-white">
            <p className="text-[14px] text-sobre-primario">Total de tu plata</p>
            <p className="text-[32px] font-extrabold tracking-tight tabular">{fmtARS(saldos.total.pesos)}</p>
            <p className="text-[14px] text-sobre-primario">
              {saldos.total.dolares != null ? fmtUSD(saldos.total.dolares) : ''} · dólar {fmtARS(ctx.dolarHoy)} · desde {fmtMesLargo(ctx.mesInicio)}
            </p>
            {saldos.total.descubiertoPesos > 0 && <p className="text-[13px] text-sobre-primario">Ya descuenta {fmtARS(saldos.total.descubiertoPesos)} de descubierto</p>}
            <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              <div className="rounded-[12px] bg-white/12 px-3 py-2">
                <p className="text-sobre-primario">Día a día</p>
                <p className="text-[16px] font-bold tabular">{fmtARS(saldos.diaADia.pesos)}</p>
              </div>
              <div className="rounded-[12px] bg-white/12 px-3 py-2">
                <p className="text-sobre-primario">Ahorros</p>
                <p className="text-[16px] font-bold tabular">{fmtARS(saldos.ahorros.pesos)}</p>
              </div>
            </div>
          </Tarjeta>
          {grupo('Día a día', saldos.cuentas.filter((s) => s.cuenta.tipo === 'dia_a_dia'), saldos.diaADia)}
        </div>
        <div className="flex flex-col gap-[14px]">
          {grupo('Ahorros', saldos.cuentas.filter((s) => s.cuenta.tipo === 'ahorro'), saldos.ahorros)}
          {tarjetasMes.length > 0 && (
            <Tarjeta titulo={`Tarjetas de ${fmtMesLargo(ctx.mesActual, true).toLowerCase()}`}>
              <div className="flex flex-col divide-y divide-borde">
                {tarjetasMes.map((t) => (
                  <Fila
                    key={t.tarjeta.id}
                    icono={
                      <IconoCirculo tono="info">
                        <CreditCard size={20} />
                      </IconoCirculo>
                    }
                    titulo={t.tarjeta.nombre}
                    sub={`Cuotas ${fmtARS(t.cuotas)} · pagaste ${fmtARS(t.pagado)}${t.ultimoPago ? ` (${fmtDiaMes(t.ultimoPago)})` : ''}`}
                    derecha={
                      t.falta === 0 ? (
                        <Etiqueta tono="ingreso">
                          <Check size={12} aria-hidden /> Pagado
                        </Etiqueta>
                      ) : (
                        <Etiqueta tono="aviso">Falta {fmtARS(t.falta)}</Etiqueta>
                      )
                    }
                  />
                ))}
              </div>
              <p className="mt-2 text-[12.5px] text-texto2">Para pagar una tarjeta, cargá un traslado desde tu cuenta hacia la tarjeta.</p>
            </Tarjeta>
          )}
        </div>
      </div>
    </Pantalla>
  );
}

/** Uso del descubierto (o aviso si la cuenta está en negativo sin tenerlo). */
function EstadoDescubierto({ s }: { s: SaldoCuenta }) {
  if (s.descubiertoUsado <= 0) return null;
  const f = (n: number) => fmtMonto(n, s.cuenta.moneda);
  if (!s.limiteDescubierto) {
    return <p className="mt-2 rounded-[12px] bg-aviso-suave px-3 py-2 text-[12.5px] font-semibold text-aviso">En negativo y sin descubierto: revisá si falta cargar algún ingreso.</p>;
  }
  return (
    <div className="mt-2 rounded-[12px] bg-campo px-3 py-2">
      <div className="mb-1.5 flex justify-between text-[12px] font-semibold">
        <span className={s.excedido ? 'text-gasto' : 'text-aviso'}>{s.excedido ? 'Te pasaste del descubierto' : 'En descubierto'}</span>
        <span className="tabular">
          {f(s.descubiertoUsado)} de {f(s.limiteDescubierto)}
        </span>
      </div>
      <Barra valor={s.descubiertoUsado / s.limiteDescubierto} tono={s.excedido ? 'gasto' : 'aviso'} etiqueta={`Descubierto usado de ${s.cuenta.nombre}`} />
    </div>
  );
}
