// Tarjeta de Inicio con todas las cotizaciones de dolarapi.com y el conversor de divisas.

import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeftRight, ArrowUpDown, RefreshCw } from 'lucide-react';
import { db } from '../data/db';
import { actualizarCotizaciones, type Cotizaciones } from '../data/cotizaciones';
import { haceCuanto } from '../data/dolarApi';
import { PESOS, convertir, fmtDivisa, fmtPrecio, type Cotizacion } from '../domain/conversor';
import { Aviso, BotonIcono, Campo, Etiqueta, Hoja, InputMonto, Select, Tarjeta, cx } from './componentes';
import { useApp } from './estado';

export function TarjetaCotizaciones() {
  const { datos } = useApp();
  const guardadas = useLiveQuery(() => db.meta.get('cotizaciones').then((m) => m?.valor as Cotizaciones | undefined), []);
  const [buscando, setBuscando] = useState(false);
  const [conversor, setConversor] = useState<string | null>(null);
  const tipoEnUso = datos.ajustes?.dolar_auto ?? true ? `USD-${datos.ajustes?.tipo_dolar ?? 'bolsa'}` : null;

  async function refrescar(forzar: boolean) {
    setBuscando(true);
    await actualizarCotizaciones(forzar);
    setBuscando(false);
  }
  useEffect(() => {
    void refrescar(false);
    const alVolver = () => document.visibilityState === 'visible' && void refrescar(false);
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);

  const lista = guardadas?.lista ?? [];
  const dolares = lista.filter((c) => c.moneda === 'USD');
  const otras = lista.filter((c) => c.moneda !== 'USD');
  const destino = tipoEnUso && lista.some((c) => c.id === tipoEnUso) ? tipoEnUso : (dolares[0]?.id ?? '');

  return (
    <Tarjeta
      titulo="Cotizaciones"
      accion={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setConversor(destino)}
            disabled={!lista.length}
            className="flex min-h-9 items-center gap-1.5 rounded-full bg-primario px-3.5 text-[13px] font-bold text-white disabled:opacity-50"
          >
            <ArrowLeftRight size={15} aria-hidden /> Conversor
          </button>
          <BotonIcono etiqueta="Actualizar cotizaciones" onClick={() => void refrescar(true)} className="!size-9">
            <RefreshCw size={16} aria-hidden className={buscando ? 'animate-spin' : ''} />
          </BotonIcono>
        </div>
      }
    >
      {!lista.length ? (
        <p className="text-[14px] text-texto2">{buscando ? 'Buscando cotizaciones…' : 'No pude traer las cotizaciones. Revisá la conexión y tocá actualizar.'}</p>
      ) : (
        <>
          <table className="w-full text-[14px] tabular">
            <caption className="sr-only">Cotizaciones en pesos, compra y venta</caption>
            <thead>
              <tr className="text-[12px] font-semibold text-texto2">
                <th scope="col" className="pb-1 text-left font-semibold">Dólar</th>
                <th scope="col" className="pb-1 text-right font-semibold">Compra</th>
                <th scope="col" className="pb-1 text-right font-semibold">Venta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde">
              {dolares.map((c) => (
                <Fila key={c.id} c={c} enUso={c.id === tipoEnUso} onClick={() => setConversor(c.id)} />
              ))}
            </tbody>
            {otras.length > 0 && (
              <>
                <thead>
                  <tr className="text-[12px] font-semibold text-texto2">
                    <th scope="col" colSpan={3} className="pb-1 pt-4 text-left font-semibold">
                      Otras monedas (oficial)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde">
                  {otras.map((c) => (
                    <Fila key={c.id} c={c} onClick={() => setConversor(c.id)} />
                  ))}
                </tbody>
              </>
            )}
          </table>
          <p className={cx('mt-2 text-[12px]', guardadas?.error ? 'font-semibold text-aviso' : 'text-texto2')}>
            {guardadas?.error ? `No se pudo actualizar; son las de ${haceCuanto(guardadas.consultado)}.` : `Actualizado ${haceCuanto(guardadas?.consultado)} · dolarapi.com`}
          </p>
        </>
      )}
      {conversor != null && <HojaConversor lista={lista} hacia={conversor} onCerrar={() => setConversor(null)} />}
    </Tarjeta>
  );
}

function Fila({ c, enUso, onClick }: { c: Cotizacion; enUso?: boolean; onClick: () => void }) {
  return (
    <tr onClick={onClick} className="cursor-pointer active:opacity-70">
      <th scope="row" className="py-2 text-left font-semibold">
        <button type="button" onClick={onClick} className="flex min-h-7 items-center gap-1.5 text-left" aria-label={`Convertir con ${c.nombre}`}>
          {c.nombre}
          {enUso && <Etiqueta tono="info">En uso</Etiqueta>}
        </button>
      </th>
      <td className="py-2 text-right font-medium">{fmtPrecio(c.compra)}</td>
      <td className="py-2 text-right font-bold">{fmtPrecio(c.venta)}</td>
    </tr>
  );
}

const CLAVE_CONVERSOR = 'billeterita-conversor';

function HojaConversor({ lista, hacia: haciaInicial, onCerrar }: { lista: Cotizacion[]; hacia: string; onCerrar: () => void }) {
  const [monto, setMonto] = useState<number | null>(() => Number(localStorage.getItem(CLAVE_CONVERSOR)) || 100000);
  const [desde, setDesde] = useState(PESOS);
  const [hacia, setHacia] = useState(haciaInicial);
  const opciones = useMemo(() => [{ id: PESOS, nombre: 'Pesos argentinos', moneda: PESOS }, ...lista], [lista]);
  const moneda = (id: string) => opciones.find((o) => o.id === id)?.moneda ?? PESOS;
  const r = monto != null ? convertir(monto, desde, hacia, lista) : null;

  const cambiarMonto = (n: number | null) => {
    setMonto(n);
    if (n != null) localStorage.setItem(CLAVE_CONVERSOR, String(n));
  };
  const invertir = () => {
    setDesde(hacia);
    setHacia(desde);
  };
  const selector = (etiqueta: string, valor: string, cambiar: (v: string) => void) => (
    <Campo etiqueta={etiqueta}>
      {(id) => (
        <Select id={id} value={valor} onChange={(e) => cambiar(e.target.value)}>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre}
            </option>
          ))}
        </Select>
      )}
    </Campo>
  );

  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Conversor" sub="Con las cotizaciones de hoy.">
      <div className="flex flex-col gap-3">
        <Campo etiqueta={`Monto (${fmtDivisa(0, moneda(desde)).split(' ')[0]})`}>
          {(id) => <InputMonto id={id} valor={monto} onCambio={cambiarMonto} placeholder="0" autoFocus />}
        </Campo>
        {selector('De', desde, setDesde)}
        <div className="-my-1 flex justify-center">
          <button type="button" onClick={invertir} aria-label="Invertir monedas" className="grid size-11 place-items-center rounded-full border-2 border-primario bg-superficie text-primario active:scale-95">
            <ArrowUpDown size={18} aria-hidden />
          </button>
        </div>
        {selector('A', hacia, setHacia)}
        <div className="rounded-[16px] bg-info-suave p-4 text-info" aria-live="polite">
          {monto == null || monto <= 0 ? (
            <p className="text-[15px] font-semibold">Escribí un monto.</p>
          ) : r ? (
            <>
              <p className="text-[13px] font-semibold opacity-80">
                {fmtDivisa(monto, moneda(desde))} son
              </p>
              <p className="text-[30px] font-extrabold tracking-tight tabular">{fmtDivisa(r.resultado, moneda(hacia))}</p>
              {r.detalle.length > 0 && <p className="mt-1 text-[12.5px] font-medium">Usa el precio de {r.detalle.join(' y el de ')}.</p>}
            </>
          ) : (
            <p className="text-[15px] font-semibold">Falta el precio de esa cotización.</p>
          )}
        </div>
        <Aviso tono="info" className="!bg-campo !text-texto2">
          De pesos a otra moneda se usa el precio de venta (lo que pagás). De otra moneda a pesos, el de compra (lo que te dan).
        </Aviso>
      </div>
    </Hoja>
  );
}
