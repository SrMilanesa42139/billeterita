import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowDown, ChevronDown, CreditCard } from 'lucide-react';
import { useApp } from '../estado';
import { Aviso, Etiqueta, IconoCirculo, InputMonto, cx } from '../componentes';
import { IconoCuenta } from '../pantallas/Inicio';
import { Descripcion, Formulario, SelectorFecha, useBorrarYVolver, useGuardarYVolver } from './comun';
import { nuevoId } from '../../data/acciones';
import { fmtARS, fmtMesLargo, fmtMonto, fmtUSD } from '../../domain/dinero';
import { mes } from '../../domain/fechas';
import { NOMBRE_CLASE, claseTraslado, entraSugerido } from '../../domain/traslados';
import { validarTraslado } from '../../domain/validaciones';
import { avisoSaldo } from '../../domain/descubierto';
import type { Cuenta, Traslado } from '../../domain/tipos';
import { TIPOS_DOLAR } from '../../data/dolarApi';

type Atajo = 'efectivo' | 'dolares' | 'tarjeta' | 'entre';

export function FormTraslado() {
  const { calc, hoy, datos } = useApp();
  const { ctx, saldos, tarjetasMes, metas } = calc;
  const [params] = useSearchParams();
  const original = params.get('id') ? ctx.traslados.find((t) => t.id === params.get('id')) : undefined;
  const base = original ?? (params.get('repetir') ? ctx.traslados.find((t) => t.id === params.get('repetir')) : undefined);

  const cuentas = ctx.cuentas.filter((c) => !c.archivada || c.id === base?.desde_cuenta_id || c.id === base?.hacia_cuenta_id);
  const tarjetas = ctx.tarjetas.filter((t) => !t.archivada || t.id === base?.hacia_tarjeta_id);
  const bancos = cuentas.filter((c) => c.tipo === 'dia_a_dia' && c.moneda === 'ARS' && !/efectivo/i.test(c.nombre));
  const efectivo = cuentas.find((c) => /efectivo/i.test(c.nombre) && c.moneda === 'ARS') ?? cuentas.find((c) => c.tipo === 'dia_a_dia' && c.moneda === 'ARS');
  const usd = cuentas.find((c) => c.moneda === 'USD' && c.tipo === 'ahorro') ?? cuentas.find((c) => c.moneda === 'USD');
  const principal = bancos[0] ?? cuentas[0];

  const [desde, setDesde] = useState(base?.desde_cuenta_id ?? principal?.id ?? '');
  const [hacia, setHacia] = useState(() =>
    base ? (base.hacia_tarjeta_id ? `t:${base.hacia_tarjeta_id}` : `c:${base.hacia_cuenta_id}`) : efectivo && efectivo.id !== principal?.id ? `c:${efectivo.id}` : '',
  );
  const [atajo, setAtajo] = useState<Atajo | null>(base ? null : 'efectivo');
  const [sale, setSale] = useState<number | null>(base?.sale ?? null);
  const [entraManual, setEntraManual] = useState<number | null>(original?.entra ?? null);
  const [fecha, setFecha] = useState(original?.fecha ?? hoy);
  const [descripcion, setDescripcion] = useState(base?.descripcion ?? '');
  const [errores, setErrores] = useState<string[]>([]);
  const guardarYVolver = useGuardarYVolver();
  const borrarYVolver = useBorrarYVolver();

  const cDesde = ctx.cuenta.get(desde);
  const haciaCuentaId = hacia.startsWith('c:') ? hacia.slice(2) : null;
  const haciaTarjetaId = hacia.startsWith('t:') ? hacia.slice(2) : null;
  const cHacia = haciaCuentaId ? ctx.cuenta.get(haciaCuentaId) : undefined;
  const tHacia = haciaTarjetaId ? ctx.tarjeta.get(haciaTarjetaId) : undefined;
  const monDesde = cDesde?.moneda ?? 'ARS';
  const monHacia = cHacia?.moneda ?? 'ARS';
  const cambiaMoneda = !!cHacia && monDesde !== monHacia;
  const dolarMes = ctx.dolar(mes(fecha));
  const sugerido = sale ? entraSugerido(sale, monDesde, monHacia, dolarMes) : null;
  const entra = cambiaMoneda ? (entraManual ?? sugerido) : null;
  const clase = claseTraslado(cDesde, cHacia, !!tHacia);
  const resumenTarjeta = tHacia ? tarjetasMes.find((t) => t.tarjeta.id === tHacia.id) : undefined;
  const tipoDolar = TIPOS_DOLAR[datos.ajustes?.tipo_dolar ?? 'bolsa'] ?? '';

  function aplicarAtajo(a: Atajo) {
    setAtajo(a);
    setEntraManual(null);
    const d = principal?.id ?? '';
    setDesde(d);
    if (a === 'efectivo' && efectivo) setHacia(`c:${efectivo.id}`);
    if (a === 'dolares' && usd) setHacia(`c:${usd.id}`);
    if (a === 'entre') {
      const otra = cuentas.find((c) => c.id !== d && c.tipo === 'dia_a_dia' && c.moneda === 'ARS' && c.id !== efectivo?.id) ?? cuentas.find((c) => c.id !== d);
      setHacia(otra ? `c:${otra.id}` : '');
    }
    if (a === 'tarjeta') {
      const t = [...tarjetasMes].sort((x, y) => y.falta - x.falta)[0];
      if (t) {
        setHacia(`t:${t.tarjeta.id}`);
        if (t.falta > 0) setSale(t.falta);
      }
    }
  }

  function cambiarHacia(v: string) {
    setHacia(v);
    setAtajo(null);
    setEntraManual(null);
    if (v.startsWith('t:') && !sale) {
      const r = tarjetasMes.find((t) => t.tarjeta.id === v.slice(2));
      if (r && r.falta > 0) setSale(r.falta);
    }
  }

  async function guardar() {
    const fila: Traslado = {
      ...(original ?? {}),
      id: original?.id ?? nuevoId(),
      fecha,
      desde_cuenta_id: desde,
      hacia_cuenta_id: haciaCuentaId,
      hacia_tarjeta_id: haciaTarjetaId,
      sale: sale ?? 0,
      entra: cambiaMoneda ? (entra ?? null) : null,
      descripcion: descripcion.trim() || null,
    };
    const errs = validarTraslado(fila, ctx);
    if (cambiaMoneda && !(fila.entra && fila.entra > 0)) errs.push('Poné cuánto entró en la otra moneda.');
    setErrores(errs);
    if (errs.length) return;
    await guardarYVolver('traslados', fila, 'Traslado guardado', !!original);
  }

  const saldoDe = (c: Cuenta) => saldos.cuentas.find((s) => s.cuenta.id === c.id)?.saldo ?? 0;
  // Saldo de «Desde» después del traslado (si se edita, se descuenta primero el traslado original).
  const saleAntes = original && original.desde_cuenta_id === desde && ctx.enPeriodo(mes(original.fecha)) ? original.sale : 0;
  const saleAhora = ctx.enPeriodo(mes(fecha)) ? (sale ?? 0) : 0;
  const aviso = cDesde && saleAhora > saleAntes ? avisoSaldo(cDesde, saldoDe(cDesde) + saleAntes - saleAhora) : null;
  const metasQueSuman = metas.filter((m) => m.estado !== 'cumplida' && (m.meta.cuenta_id === haciaCuentaId || (!m.meta.cuenta_id && cHacia?.tipo === 'ahorro')));
  const frase = {
    pasaste_a_ahorro: `Suma a tus ahorros${metasQueSuman.length ? ` y a la meta «${metasQueSuman[0].meta.nombre}»` : ''}.`,
    sacaste_de_ahorro: 'Resta de tus ahorros, pero no es un gasto.',
    pago_tarjeta: 'No es un gasto nuevo: las compras ya están cargadas en Tarjetas.',
    entre_cuentas: 'No es un gasto: la plata sigue siendo tuya, solo cambia de lugar.',
  }[clase];

  return (
    <Formulario
      titulo={original ? 'Editar traslado' : 'Traslado'}
      textoGuardar="Guardar traslado"
      onGuardar={guardar}
      errores={errores}
      onBorrar={original ? () => void borrarYVolver('traslados', original.id, 'Traslado borrado') : undefined}
    >
      <div className="grid grid-cols-2 gap-2">
        {([['efectivo', 'Sacar efectivo'], ['dolares', 'Comprar dólares'], ['tarjeta', 'Pagar tarjeta'], ['entre', 'Entre cuentas']] as const).map(([a, t]) => (
          <button
            key={a}
            type="button"
            aria-pressed={atajo === a}
            onClick={() => aplicarAtajo(a)}
            className={cx('min-h-11 rounded-[12px] border text-[14.5px] font-bold', atajo === a ? 'border-primario bg-primario text-white' : 'border-borde-campo bg-superficie')}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex flex-col items-stretch">
        <div className="rounded-[16px] border border-borde bg-superficie p-3.5">
          <p className="text-[12px] font-bold uppercase tracking-[0.04em] text-texto2">Desde</p>
          <SelectorVisual
            etiqueta="Desde qué cuenta"
            valor={desde}
            onCambio={(v) => (setDesde(v), setAtajo(null), setEntraManual(null))}
            visual={
              cDesde ? (
                <>
                  <IconoCuenta cuenta={cDesde} />
                  <Textos titulo={cDesde.nombre} sub={`Saldo ${fmtMonto(saldoDe(cDesde), cDesde.moneda)}`} />
                </>
              ) : (
                <Textos titulo="Elegí una cuenta" />
              )
            }
          >
            {cuentas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} · {fmtMonto(saldoDe(c), c.moneda)}
              </option>
            ))}
          </SelectorVisual>
          <div className="mt-2 flex items-center justify-between gap-3 border-t border-borde pt-3">
            <label htmlFor="sale" className="text-[14px] font-medium text-texto2">
              Sale
            </label>
            <div className="flex items-baseline gap-1">
              <span className="text-[20px] font-bold text-texto2" aria-hidden>
                {monDesde === 'USD' ? 'US$' : '$'}
              </span>
              <InputMonto id="sale" autoAncho valor={sale} onCambio={setSale} placeholder="0" className="!h-auto max-w-[11ch] !border-0 !bg-transparent !p-0 text-right !text-[28px] !font-extrabold" />
            </div>
          </div>
        </div>
        <div className="relative z-10 -my-2.5 flex justify-center" aria-hidden>
          <span className="grid size-8 place-items-center rounded-full border-2 border-primario bg-superficie text-primario">
            <ArrowDown size={16} />
          </span>
        </div>
        <div className="rounded-[16px] border border-borde bg-superficie p-3.5">
          <p className="text-[12px] font-bold uppercase tracking-[0.04em] text-texto2">Hacia</p>
          <SelectorVisual
            etiqueta="Hacia qué cuenta o tarjeta"
            valor={hacia}
            onCambio={cambiarHacia}
            visual={
              cHacia ? (
                <>
                  <IconoCuenta cuenta={cHacia} />
                  <Textos titulo={cHacia.nombre} sub={`${cHacia.tipo === 'ahorro' ? 'Ahorro' : 'Día a día'} · ${fmtMonto(saldoDe(cHacia), cHacia.moneda)}`} />
                </>
              ) : tHacia ? (
                <>
                  <IconoCirculo tono="info">
                    <CreditCard size={20} />
                  </IconoCirculo>
                  <Textos titulo={tHacia.nombre} sub={`Resumen de ${fmtMesLargo(ctx.mesActual, true).toLowerCase()}: ${fmtARS(resumenTarjeta?.cuotas ?? 0)}${resumenTarjeta?.pagado ? ` · pagaste ${fmtARS(resumenTarjeta.pagado)}` : ''}`} />
                </>
              ) : (
                <Textos titulo="Elegí a dónde va" />
              )
            }
          >
            <option value="" disabled>
              Elegí…
            </option>
            <optgroup label="Cuentas">
              {cuentas
                .filter((c) => c.id !== desde)
                .map((c) => (
                  <option key={c.id} value={`c:${c.id}`}>
                    {c.nombre}
                  </option>
                ))}
            </optgroup>
            {tarjetas.length > 0 && (
              <optgroup label="Pagar tarjeta">
                {tarjetas.map((t) => (
                  <option key={t.id} value={`t:${t.id}`}>
                    {t.nombre}
                  </option>
                ))}
              </optgroup>
            )}
          </SelectorVisual>
          {cambiaMoneda && (
            <div className="mt-2 border-t border-borde pt-3">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="entra" className="text-[14px] font-medium text-texto2">
                  Entra
                </label>
                <div className="flex items-baseline gap-1">
                  <span className="text-[20px] font-bold text-ingreso" aria-hidden>
                    {monHacia === 'USD' ? 'US$' : '$'}
                  </span>
                  <InputMonto id="entra" autoAncho valor={entra} onCambio={setEntraManual} placeholder="0" className="!h-auto max-w-[11ch] !border-0 !bg-transparent !p-0 text-right !text-[28px] !font-extrabold !text-ingreso" />
                </div>
              </div>
              {sale && dolarMes ? (
                <p className="mt-1 text-[12.5px] font-medium text-texto2">
                  Con el dólar {tipoDolar} de {fecha === hoy ? 'hoy' : 'ese mes'} ({fmtARS(dolarMes)}) serían {monHacia === 'USD' ? fmtUSD(sugerido ?? 0) : fmtARS(sugerido ?? 0)}. Corregilo con lo que recibiste.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}

      {cDesde && (cHacia || tHacia) && (
        <div className="flex items-start gap-3 rounded-[14px] bg-campo px-3.5 py-3">
          <Etiqueta tono={clase === 'pasaste_a_ahorro' ? 'ingreso' : clase === 'sacaste_de_ahorro' ? 'aviso' : clase === 'pago_tarjeta' ? 'info' : 'neutro'}>{NOMBRE_CLASE[clase]}</Etiqueta>
          <p className="text-[13px] font-medium text-texto2">{frase}</p>
        </div>
      )}

      <SelectorFecha valor={fecha} onCambio={setFecha} />
      <Descripcion valor={descripcion} onCambio={setDescripcion} placeholder="Ej.: extracción del cajero" />
    </Formulario>
  );
}

function Textos({ titulo, sub }: { titulo: string; sub?: string }) {
  return (
    <span className="min-w-0 flex-1 text-left">
      <span className="block truncate text-[15px] font-bold">{titulo}</span>
      {sub && <span className="block truncate text-[12.5px] font-medium text-texto2">{sub}</span>}
    </span>
  );
}

/** Fila visual con un <select> nativo transparente encima (en el iPhone abre la rueda nativa). */
function SelectorVisual({ etiqueta, valor, onCambio, visual, children }: { etiqueta: string; valor: string; onCambio: (v: string) => void; visual: ReactNode; children: ReactNode }) {
  return (
    <div className="relative mt-1.5 flex min-h-12 items-center gap-3 rounded-[12px] focus-within:outline-2 focus-within:outline-primario">
      {visual}
      <ChevronDown size={18} className="shrink-0 text-texto2" aria-hidden />
      <select aria-label={etiqueta} value={valor} onChange={(e) => onCambio(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        {children}
      </select>
    </div>
  );
}
