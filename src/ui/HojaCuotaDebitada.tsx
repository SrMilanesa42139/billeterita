// «Cuota debitada»: registra el pago del resumen de una tarjeta (o de la cuota de una compra) desde una cuenta.
// Por dentro es un traslado «Pago de tarjeta»: recién ahí la plata sale de la cuenta del día a día.

import { useState } from 'react';
import { Aviso, Boton, Campo, Chip, Hoja, InputMonto, Select } from './componentes';
import { SelectorFecha } from './formularios/comun';
import { useApp, useAvisar } from './estado';
import { deshacer, guardar, nuevoId } from '../data/acciones';
import { avisoSaldo } from '../domain/descubierto';
import { fmtARS, fmtMes, fmtMesLargo } from '../domain/dinero';
import { mes } from '../domain/fechas';
import { cuotaEnMes, infoCompra, pagadoDeCompra } from '../domain/tarjetas';
import type { Tarjeta, Traslado } from '../domain/tipos';

const ULTIMA = 'billeterita-ultima-cuenta';

export function HojaCuotaDebitada({ tarjeta, compraId, onCerrar }: { tarjeta: Tarjeta; compraId?: string; onCerrar: () => void }) {
  const { calc, hoy } = useApp();
  const { ctx, saldos, tarjetasMes } = calc;
  const avisar = useAvisar();
  const resumen = tarjetasMes.find((t) => t.tarjeta.id === tarjeta.id);
  const compra = compraId ? ctx.compras.find((c) => c.id === compraId) : undefined;
  const info = compra ? infoCompra(compra, tarjeta, ctx.mesActual) : null;
  const cuotaCompra = compra && info ? cuotaEnMes(compra, info, ctx.mesActual, () => ctx.dolarHoy) : 0;
  const faltaCompra = compra ? Math.max(0, cuotaCompra - pagadoDeCompra(ctx, compra.id)) : 0;
  const total = compra ? faltaCompra : (resumen?.falta ?? 0);

  // Solo cuentas en pesos: el resumen de la tarjeta está en pesos.
  const cuentas = ctx.cuentas.filter((c) => c.moneda === 'ARS' && (!c.archivada || c.id === tarjeta.cuenta_debito_id));
  const fija = cuentas.find((c) => c.id === tarjeta.cuenta_debito_id);
  const [cuentaId, setCuentaId] = useState(
    () => fija?.id ?? cuentas.find((c) => c.id === localStorage.getItem(ULTIMA))?.id ?? cuentas.find((c) => c.tipo === 'dia_a_dia')?.id ?? cuentas[0]?.id ?? '',
  );
  const [modo, setModo] = useState<'total' | 'otro'>('total');
  const [monto, setMonto] = useState<number | null>(total || null);
  const [fecha, setFecha] = useState(hoy);
  const [recordar, setRecordar] = useState(!fija);
  const [guardando, setGuardando] = useState(false);

  const cuenta = ctx.cuenta.get(cuentaId);
  const importe = modo === 'total' ? total : (monto ?? 0);
  const saldo = saldos.cuentas.find((s) => s.cuenta.id === cuentaId)?.saldo ?? 0;
  const despues = ctx.enPeriodo(mes(fecha)) ? saldo - importe : saldo;
  const aviso = cuenta && importe > 0 ? avisoSaldo(cuenta, despues) : null;
  const nombreMes = fmtMesLargo(ctx.mesActual, true).toLowerCase();
  const titulo = compra ? `Cuota de ${compra.descripcion?.trim() || 'la compra'}` : `${tarjeta.nombre} · resumen de ${nombreMes}`;

  async function confirmar() {
    if (!cuenta || !(importe > 0)) return;
    setGuardando(true);
    const cuotaN = info && !info.debito ? ` ${Math.min(info.cuotas, info.pagadas)}/${info.cuotas}` : '';
    const fila: Traslado = {
      id: nuevoId(),
      fecha,
      desde_cuenta_id: cuenta.id,
      hacia_cuenta_id: null,
      hacia_tarjeta_id: tarjeta.id,
      sale: Math.round(importe * 100) / 100,
      entra: null,
      compra_id: compra?.id ?? null,
      descripcion: compra
        ? `Cuota${cuotaN} ${compra.descripcion?.trim() || ''} (${tarjeta.nombre})`.replace(/\s+/g, ' ').trim()
        : `Resumen ${tarjeta.nombre} ${fmtMes(ctx.mesActual)}${modo === 'otro' && importe < total ? ' (pago parcial)' : ''}`,
    };
    const anterior = await guardar('traslados', fila);
    localStorage.setItem(ULTIMA, cuenta.id);
    if (recordar && tarjeta.cuenta_debito_id !== cuenta.id) await guardar('tarjetas', { ...tarjeta, cuenta_debito_id: cuenta.id });
    setGuardando(false);
    onCerrar();
    avisar({ texto: `Cuota debitada: ${fmtARS(importe)} de ${cuenta.nombre}`, accion: { texto: 'Deshacer', hacer: () => deshacer('traslados', fila.id, anterior) } });
  }

  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Cuota debitada" sub={titulo}>
      <div className="flex flex-col gap-3">
        {compra ? (
          <div className="rounded-[14px] bg-campo px-3.5 py-3 text-[13.5px]">
            <div className="flex justify-between">
              <span className="text-texto2">Cuota de {nombreMes}</span>
              <span className="font-bold tabular">{fmtARS(cuotaCompra)}</span>
            </div>
            {cuotaCompra - faltaCompra > 0 && (
              <div className="flex justify-between">
                <span className="text-texto2">Ya debitado</span>
                <span className="font-bold tabular">−{fmtARS(cuotaCompra - faltaCompra)}</span>
              </div>
            )}
          </div>
        ) : (
          resumen && (
            <div className="rounded-[14px] bg-campo px-3.5 py-3 text-[13.5px]">
              {resumen.saldoAnterior !== 0 && (
                <div className="flex justify-between">
                  <span className="text-texto2">{resumen.saldoAnterior > 0 ? 'Saldo anterior sin pagar' : 'Saldo a favor'}</span>
                  <span className="font-bold tabular">{fmtARS(resumen.saldoAnterior)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-texto2">Cuotas y débitos de {nombreMes}</span>
                <span className="font-bold tabular">{fmtARS(resumen.cuotas)}</span>
              </div>
              {resumen.pagado > 0 && (
                <div className="flex justify-between">
                  <span className="text-texto2">Ya pagaste este mes</span>
                  <span className="font-bold tabular">−{fmtARS(resumen.pagado)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between border-t border-borde pt-1">
                <span className="font-semibold">Falta pagar</span>
                <span className="font-extrabold tabular">{fmtARS(resumen.falta)}</span>
              </div>
            </div>
          )
        )}

        <div className="flex flex-wrap gap-2">
          <Chip activo={modo === 'total'} onClick={() => setModo('total')}>
            {compra ? 'La cuota' : 'Total'} · {fmtARS(total)}
          </Chip>
          <Chip activo={modo === 'otro'} onClick={() => setModo('otro')}>
            {compra ? 'Otro monto' : 'Mínimo u otro monto'}
          </Chip>
        </div>
        {modo === 'otro' && (
          <Campo etiqueta="Monto que se debita" ayuda={compra ? undefined : 'Lo que no pagues pasa al resumen del mes que viene.'}>
            {(id) => <InputMonto id={id} valor={monto} onCambio={setMonto} placeholder="0" autoFocus />}
          </Campo>
        )}

        <Campo etiqueta="Se debita de" ayuda={fija && fija.id === cuentaId ? `Cuenta fija de ${tarjeta.nombre}.` : undefined}>
          {(id) => (
            <Select id={id} value={cuentaId} onChange={(e) => setCuentaId(e.target.value)}>
              {cuentas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Select>
          )}
        </Campo>
        {cuenta && cuenta.id !== tarjeta.cuenta_debito_id && (
          <label className="flex min-h-11 items-center gap-2.5 text-[14px] font-medium">
            <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} className="size-5 accent-[var(--color-primario)]" />
            Usar siempre {cuenta.nombre} para {tarjeta.nombre}
          </label>
        )}

        <SelectorFecha valor={fecha} onCambio={setFecha} />

        {cuenta && importe > 0 && (
          <div className="rounded-[16px] bg-info-suave p-4 text-info" aria-live="polite">
            <p className="text-[13px] font-semibold opacity-80">Se va a debitar</p>
            <p className="text-[26px] font-extrabold tracking-tight tabular">{fmtARS(importe)}</p>
            <p className="text-[14px] font-semibold">de {cuenta.nombre}</p>
            <p className="mt-1 text-[12.5px] font-medium">
              Saldo: {fmtARS(saldo)} → después: {fmtARS(despues)}
            </p>
          </div>
        )}
        {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
        {!cuentas.length && <Aviso tono="aviso">No tenés cuentas en pesos para debitar.</Aviso>}

        <Boton className="h-[54px] text-[17px]" onClick={() => void confirmar()} disabled={guardando || !cuenta || !(importe > 0)}>
          {importe > 0 ? `Confirmar débito de ${fmtARS(importe)}` : total > 0 ? 'Escribí el monto' : 'No hay nada para pagar'}
        </Boton>
        <Boton variante="texto" onClick={onCerrar}>
          Cancelar
        </Boton>
      </div>
    </Hoja>
  );
}
