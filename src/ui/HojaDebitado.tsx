// «Debitado»: confirma que el banco cobró un débito automático de cuenta y registra el gasto en esa cuenta.

import { useState } from 'react';
import { Aviso, Boton, Campo, Hoja, InputMonto, Select } from './componentes';
import { SelectorFecha } from './formularios/comun';
import { useApp, useAvisar } from './estado';
import { deshacer, guardar, nuevoId } from '../data/acciones';
import { avisoSaldo } from '../domain/descubierto';
import { fmtMonto } from '../domain/dinero';
import { mes } from '../domain/fechas';
import { fechaDebito } from '../domain/debitos';
import type { DebitoCuenta, Movimiento } from '../domain/tipos';

export function HojaDebitado({ debito, onCerrar }: { debito: DebitoCuenta; onCerrar: () => void }) {
  const { calc, hoy } = useApp();
  const { ctx, saldos } = calc;
  const avisar = useAvisar();
  const cuentas = ctx.cuentas.filter((c) => !c.archivada || c.id === debito.cuenta_id);
  const [cuentaId, setCuentaId] = useState(debito.cuenta_id);
  const [monto, setMonto] = useState<number | null>(debito.monto);
  const fechaPrevista = fechaDebito(debito, ctx.mesActual);
  const [fecha, setFecha] = useState(fechaPrevista && fechaPrevista <= hoy ? fechaPrevista : hoy);
  const [guardando, setGuardando] = useState(false);

  const cuenta = ctx.cuenta.get(cuentaId);
  const importe = monto ?? 0;
  const saldo = saldos.cuentas.find((s) => s.cuenta.id === cuentaId)?.saldo ?? 0;
  const despues = ctx.enPeriodo(mes(fecha)) ? saldo - importe : saldo;
  const aviso = cuenta && importe > 0 ? avisoSaldo(cuenta, despues) : null;
  const moneda = cuenta?.moneda ?? 'ARS';

  async function confirmar() {
    if (!cuenta || !(importe > 0)) return;
    setGuardando(true);
    const fila: Movimiento = {
      id: nuevoId(),
      fecha,
      categoria_id: debito.categoria_id,
      cuenta_id: cuenta.id,
      monto: Math.round(importe * 100) / 100,
      descripcion: debito.descripcion,
      debito_id: debito.id,
    };
    const anterior = await guardar('movimientos', fila);
    setGuardando(false);
    onCerrar();
    avisar({ texto: `${debito.descripcion}: debitado ${fmtMonto(importe, moneda)}`, accion: { texto: 'Deshacer', hacer: () => deshacer('movimientos', fila.id, anterior) } });
  }

  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Debitado" sub={`${debito.descripcion} · ${ctx.categoria.get(debito.categoria_id)?.nombre ?? ''}`}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Monto que te debitaron" ayuda={`El débito es de ${fmtMonto(debito.monto, moneda)} por mes; si el banco cobró otro monto, corregilo.`}>
          {(id) => <InputMonto id={id} valor={monto} onCambio={setMonto} placeholder="0" />}
        </Campo>
        <Campo etiqueta="Se debitó de">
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
        <SelectorFecha valor={fecha} onCambio={setFecha} />
        {cuenta && importe > 0 && (
          <div className="rounded-[16px] bg-info-suave p-4 text-info" aria-live="polite">
            <p className="text-[13px] font-semibold opacity-80">Se descuenta</p>
            <p className="text-[26px] font-extrabold tracking-tight tabular">{fmtMonto(importe, moneda)}</p>
            <p className="text-[14px] font-semibold">de {cuenta.nombre}</p>
            <p className="mt-1 text-[12.5px] font-medium">
              Saldo: {fmtMonto(saldo, moneda)} → después: {fmtMonto(despues, moneda)}
            </p>
          </div>
        )}
        {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
        <Boton className="h-[54px] text-[17px]" onClick={() => void confirmar()} disabled={guardando || !cuenta || !(importe > 0)}>
          {importe > 0 ? `Confirmar: debitado ${fmtMonto(importe, moneda)}` : 'Escribí el monto'}
        </Boton>
        <Boton variante="texto" onClick={onCerrar}>
          Cancelar
        </Boton>
      </div>
    </Hoja>
  );
}
