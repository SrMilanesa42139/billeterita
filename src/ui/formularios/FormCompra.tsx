import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CreditCard, Repeat } from 'lucide-react';
import { useApp } from '../estado';
import { Campo, Input, MontoGrande, Segmentado, Select, cx } from '../componentes';
import { Descripcion, Formulario, SelectorFecha, useBorrarYVolver, useGuardarYVolver } from './comun';
import { nuevoId } from '../../data/acciones';
import { fmtARS, fmtDiaMes, fmtMes, fmtMonto } from '../../domain/dinero';
import { cuotasPorTarjeta, diaCierre, infoCompra } from '../../domain/tarjetas';
import { validarCompra } from '../../domain/validaciones';
import type { CompraTarjeta, Moneda } from '../../domain/tipos';

const OPCIONES_CUOTAS = [1, 3, 6, 12, 18];

export function FormCompra() {
  const { calc, hoy } = useApp();
  const { ctx } = calc;
  const [params] = useSearchParams();
  const original = params.get('id') ? ctx.compras.find((c) => c.id === params.get('id')) : undefined;
  const tarjetas = ctx.tarjetas.filter((t) => !t.archivada || t.id === original?.tarjeta_id);
  const [monto, setMonto] = useState<number | null>(original?.monto_total ?? null);
  const [tarjeta, setTarjeta] = useState(original?.tarjeta_id ?? tarjetas[0]?.id ?? '');
  const [debito, setDebito] = useState(!!original?.debito_automatico);
  const [fin, setFin] = useState(original?.fin?.slice(0, 7) ?? '');
  const [cuotas, setCuotas] = useState(original?.cuotas ?? 1);
  const [otra, setOtra] = useState(!!original && !OPCIONES_CUOTAS.includes(original.cuotas));
  const [categoria, setCategoria] = useState(original?.categoria_id ?? '');
  const [descripcion, setDescripcion] = useState(original?.descripcion ?? '');
  const [moneda, setMoneda] = useState<Moneda>(original?.moneda ?? 'ARS');
  const [fecha, setFecha] = useState(original?.fecha ?? hoy);
  const [errores, setErrores] = useState<string[]>([]);
  const guardarYVolver = useGuardarYVolver();
  const borrarYVolver = useBorrarYVolver();

  const categorias = ctx.categorias.filter((c) => c.tipo === 'gasto' && (!c.archivada || c.id === categoria));
  const tj = ctx.tarjeta.get(tarjeta);
  const fila: CompraTarjeta = {
    ...(original ?? {}),
    id: original?.id ?? nuevoId(),
    fecha,
    tarjeta_id: tarjeta,
    categoria_id: categoria,
    descripcion: descripcion.trim() || null,
    moneda,
    monto_total: monto ?? 0,
    cuotas: debito ? 1 : Math.max(1, Math.min(72, Math.round(cuotas || 1))),
    debito_automatico: debito,
    fin: debito && fin ? `${fin}-01` : null,
  };
  const info = tj ? infoCompra(fila, tj, ctx.mesActual) : null;
  const cuotaPesos = info ? (moneda === 'USD' ? info.valorCuota * ctx.dolar(info.primera) : info.valorCuota) : 0;
  // Cómo queda el resumen del mes de la primera cuota: cuotas ya comprometidas + la nueva.
  const yaComprometido = info ? (cuotasPorTarjeta(ctx, info.primera).get(tarjeta) ?? 0) - (original && original.tarjeta_id === tarjeta ? cuotaOriginal() : 0) : 0;

  function cuotaOriginal() {
    if (!original || !info) return 0;
    const io = infoCompra(original, ctx.tarjeta.get(original.tarjeta_id), ctx.mesActual);
    if (info.primera < io.primera || (io.ultima != null && info.primera > io.ultima)) return 0;
    return original.moneda === 'USD' ? io.valorCuota * ctx.dolar(info.primera) : io.valorCuota;
  }

  async function guardar() {
    const errs = validarCompra(fila, ctx);
    setErrores(errs);
    if (errs.length) return;
    await guardarYVolver('compras_tarjeta', fila, debito ? 'Débito automático guardado' : 'Compra guardada', !!original);
  }

  return (
    <Formulario
      titulo={original ? (original.debito_automatico ? 'Editar débito automático' : 'Editar compra') : 'Compra con tarjeta'}
      textoGuardar={debito ? 'Guardar débito automático' : 'Guardar compra'}
      onGuardar={guardar}
      errores={errores}
      onBorrar={original ? () => void borrarYVolver('compras_tarjeta', original.id, original.debito_automatico ? 'Débito borrado' : 'Compra borrada') : undefined}
    >
      <MontoGrande etiqueta={debito ? 'Monto por mes' : 'Monto total'} valor={monto} onCambio={setMonto} moneda={moneda} autoFocus={!original} />
      <div className="-mt-2 flex justify-center">
        <div className="w-44">
          <Segmentado etiqueta="Moneda" valor={moneda} onChange={setMoneda} opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'US$' }]} />
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-texto2">Tarjeta</legend>
        {tarjetas.length ? (
          <div className="grid grid-cols-2 gap-2.5">
            {tarjetas.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === tarjeta}
                onClick={() => setTarjeta(t.id)}
                className={cx('flex min-h-[60px] items-center gap-2.5 rounded-[14px] border-2 px-3 text-left', t.id === tarjeta ? 'border-primario bg-superficie' : 'border-borde-campo bg-campo')}
              >
                <CreditCard size={20} aria-hidden className="shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-bold">{t.nombre}</span>
                  <span className="block text-[12px] font-medium text-texto2">{t.dia_cierre ? `Cierra el día ${t.dia_cierre}` : 'Sin día de cierre'}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[14px] text-texto2">Primero agregá una tarjeta en Más → Configuración.</p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-texto2">Cuotas</legend>
        <div className="grid grid-cols-7 gap-2">
          {OPCIONES_CUOTAS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={!debito && !otra && cuotas === n}
              onClick={() => (setDebito(false), setOtra(false), setCuotas(n))}
              className={cx('min-h-11 rounded-[12px] border text-[15px] font-bold whitespace-nowrap', !debito && !otra && cuotas === n ? 'border-primario bg-primario text-white' : 'border-borde-campo bg-campo', n === 1 && 'col-span-2')}
            >
              {n === 1 ? '1 pago' : n}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={!debito && otra}
            onClick={() => (setDebito(false), setOtra(true))}
            className={cx('min-h-11 rounded-[12px] border text-[14px] font-bold', !debito && otra ? 'border-primario bg-primario text-white' : 'border-borde-campo bg-campo')}
          >
            Otra
          </button>
        </div>
        <button
          type="button"
          aria-pressed={debito}
          onClick={() => setDebito(true)}
          className={cx('mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border text-[15px] font-bold', debito ? 'border-primario bg-primario text-white' : 'border-borde-campo bg-campo')}
        >
          <Repeat size={17} aria-hidden /> Débito automático · todos los meses
        </button>
        {debito && (
          <Campo etiqueta="Último mes que se cobra (opcional)" ayuda="Vacío = sigue todos los meses. Para darlo de baja, poné el último mes que te cobran." className="mt-3">
            {(id) => <Input id={id} type="month" min="2000-01" value={fin} onChange={(e) => setFin(e.target.value)} />}
          </Campo>
        )}
        {!debito && otra && (
          <Input
            className="mt-2"
            inputMode="numeric"
            aria-label="Cantidad de cuotas (hasta 72)"
            placeholder="Cantidad de cuotas (hasta 72)"
            value={cuotas || ''}
            onChange={(e) => setCuotas(Number(e.target.value.replace(/\D/g, '').slice(0, 2)) || 0)}
          />
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-2.5">
        <Campo etiqueta="Categoría">
          {(id) => (
            <Select id={id} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">Elegí…</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Select>
          )}
        </Campo>
        <Descripcion etiqueta={debito ? '¿Qué es?' : '¿Qué compraste?'} valor={descripcion} onCambio={setDescripcion} placeholder={debito ? 'Ej.: Netflix' : 'Ej.: auriculares'} />
      </div>

      <SelectorFecha valor={fecha} onCambio={setFecha} />

      {info && (monto ?? 0) > 0 && tj && (
        <div className="rounded-[16px] bg-info-suave p-4 text-info" aria-live="polite">
          {info.debito ? (
            <>
              <p className="text-[19px] font-extrabold tabular">{fmtMonto(info.valorCuota, moneda)} por mes</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[12px] font-semibold opacity-80">Primer cobro</p>
                  <p className="text-[15px] font-bold">{fmtMes(info.primera)}</p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold opacity-80">Hasta</p>
                  <p className="text-[15px] font-bold">{info.ultima ? fmtMes(info.ultima) : 'Sin fin'}</p>
                </div>
              </div>
              <p className="mt-2 text-[13px] font-medium">
                Se cobra en cada resumen de {tj.nombre}, empezando por el de {fmtMes(info.primera)} (alta el {fmtDiaMes(fecha)}, {Number(fecha.slice(8, 10)) <= diaCierre(tj) ? 'antes' : 'después'} del cierre del día {diaCierre(tj)}).
                {info.ultima && info.ultima < ctx.mesActual ? ' Ya está dado de baja.' : ''}
              </p>
            </>
          ) : (
            <>
              <p className="text-[19px] font-extrabold tabular">
                {info.cuotas === 1 ? `1 pago de ${fmtMonto(info.valorCuota, moneda)}` : `${info.cuotas} cuotas de ${fmtMonto(info.valorCuota, moneda)}`}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[12px] font-semibold opacity-80">{info.cuotas === 1 ? 'Se paga en' : 'Primera cuota'}</p>
                  <p className="text-[15px] font-bold">{fmtMes(info.primera)}</p>
                </div>
                {info.cuotas > 1 && info.ultima && (
                  <div>
                    <p className="text-[12px] font-semibold opacity-80">Última cuota</p>
                    <p className="text-[15px] font-bold">{fmtMes(info.ultima)}</p>
                  </div>
                )}
              </div>
              <p className="mt-2 text-[13px] font-medium">
                Compraste el {fmtDiaMes(fecha)}, {Number(fecha.slice(8, 10)) <= diaCierre(tj) ? 'antes' : 'después'} del cierre de {tj.nombre} (día {diaCierre(tj)}): la 1ª cuota se paga con el resumen de {fmtMes(info.primera)}.
              </p>
            </>
          )}
          {moneda === 'USD' && (
            <p className="mt-1 text-[13px] font-medium">{info.debito ? 'Cada mes' : 'Cada cuota'} ≈ {fmtARS(cuotaPesos)} con el dólar de hoy.</p>
          )}
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-info/15 pt-3">
            <p className="text-[13px] font-medium">
              Tu resumen de {tj.nombre} de {fmtMes(info.primera)} quedaría en
            </p>
            <p className="text-right text-[17px] font-extrabold whitespace-nowrap tabular">{fmtARS(yaComprometido + cuotaPesos)}</p>
          </div>
        </div>
      )}
    </Formulario>
  );
}
