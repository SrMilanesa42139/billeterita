// Asistente del primer uso (especificación §3.2): mes de inicio, cuentas, tarjetas y dólar del mes.

import { useRef, useState, type ReactNode } from 'react';
import { Plus, Trash2, Wallet, FlaskConical, Upload } from 'lucide-react';
import { guardar, guardarFilas, nuevoId, reemplazarTodo } from '../../data/acciones';
import { categoriasIniciales, cuentasIniciales, tarjetasIniciales } from '../../data/iniciales';
import { consultarDolar } from '../../data/dolarApi';
import { datosDemo } from '../../data/demo';
import { modoLocal, supabase } from '../../data/supabase';
import { leerRespaldoJSON } from '../../data/respaldo';
import { hoyLocal, mes } from '../../domain/fechas';
import { fmtMesLargo } from '../../domain/dinero';
import type { Cuenta, Tarjeta } from '../../domain/tipos';
import { Aviso, Boton, Campo, Chip, Input, InputMonto, Select, Segmentado, cx } from '../componentes';
import { useAvisar } from '../estado';

const PASOS = ['Mes de inicio', 'Tus cuentas', 'Tus tarjetas', 'Dólar del mes'];

export function Asistente() {
  const hoy = hoyLocal();
  const [paso, setPaso] = useState(0);
  const [nombre, setNombre] = useState('');
  const [mesInicio, setMesInicio] = useState(mes(hoy).slice(0, 7));
  const [cuentas, setCuentas] = useState<Cuenta[]>(cuentasIniciales);
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>(tarjetasIniciales);
  const [dolar, setDolar] = useState<number | null>(null);
  const [dolarAuto, setDolarAuto] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const avisar = useAvisar();
  const archivo = useRef<HTMLInputElement>(null);

  const editarCuenta = (i: number, c: Partial<Cuenta>) => setCuentas((xs) => xs.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const editarTarjeta = (i: number, t: Partial<Tarjeta>) => setTarjetas((xs) => xs.map((x, j) => (j === i ? { ...x, ...t } : x)));

  async function traerDolar() {
    setBuscando(true);
    setError(null);
    try {
      setDolar((await consultarDolar('bolsa')).valor);
    } catch {
      setError('No pude traer el dólar. Escribilo a mano.');
    }
    setBuscando(false);
  }

  function siguiente() {
    setError(null);
    if (paso === 1) {
      const validas = cuentas.filter((c) => c.nombre.trim());
      if (!validas.length) return setError('Necesitás al menos una cuenta.');
      if (new Set(validas.map((c) => c.nombre.trim().toLowerCase())).size !== validas.length) return setError('Hay dos cuentas con el mismo nombre.');
    }
    if (paso === 2 && tarjetas.some((t) => t.nombre.trim() && t.dia_cierre != null && (t.dia_cierre < 1 || t.dia_cierre > 31))) {
      return setError('El día de cierre va de 1 a 31.');
    }
    setPaso((p) => p + 1);
    if (paso === 2 && dolar == null) void traerDolar();
  }

  async function terminar() {
    if (!(dolar && dolar > 0) && !dolarAuto) return setError('Cargá el dólar del mes (o activá la actualización automática).');
    setGuardando(true);
    const mi = `${mesInicio}-01`;
    await guardarFilas('categorias', categoriasIniciales());
    await guardarFilas('cuentas', cuentas.filter((c) => c.nombre.trim()).map((c, i) => ({ ...c, nombre: c.nombre.trim(), orden: i })));
    await guardarFilas('tarjetas', tarjetas.filter((t) => t.nombre.trim()).map((t, i) => ({ ...t, nombre: t.nombre.trim(), orden: i })));
    if (dolar && dolar > 0) await guardar('dolar_mensual', { id: nuevoId(), mes: mes(hoy), valor: dolar, fuente: dolarAuto ? 'auto' : 'manual' });
    await guardar('ajustes', { id: nuevoId(), mes_inicio: mi, meses_promedio: 3, nombre: nombre.trim() || null, dolar_auto: dolarAuto, tipo_dolar: 'bolsa' });
    avisar({ texto: '¡Listo! Ya podés empezar a cargar.' });
  }

  async function probarDemo() {
    await reemplazarTodo(datosDemo(hoy));
    avisar({ texto: 'Cargué datos de ejemplo para que pruebes.' });
  }

  async function importar(f: File) {
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const [{ default: ExcelJS }, { planillaADatos }] = await Promise.all([import('exceljs'), import('../../data/planilla')]);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(await f.arrayBuffer());
        const { datos, avisos } = planillaADatos(wb);
        await reemplazarTodo(datos);
        avisar({ texto: avisos.length ? `Planilla importada con ${avisos.length} avisos.` : 'Planilla importada.' });
      } else {
        await reemplazarTodo(leerRespaldoJSON(await f.text()));
        avisar({ texto: 'Respaldo importado.' });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pude leer el archivo.');
    }
  }

  return (
    <div className="min-h-dvh bg-fondo pt-safe pb-safe">
      <div className="bg-encabezado px-5 pb-20 pt-10 text-white">
        <div className="mx-auto max-w-xl">
          <div className="mb-4 flex items-center gap-2 text-sobre-primario">
            <Wallet size={20} aria-hidden />
            <span className="text-[14px] font-semibold">Billeterita · primer uso</span>
          </div>
          <h1 className="text-[28px] font-extrabold tracking-tight">{PASOS[paso]}</h1>
          <ol className="mt-4 flex gap-1.5" aria-label="Pasos">
            {PASOS.map((p, i) => (
              <li key={p} aria-current={i === paso ? 'step' : undefined} className={cx('h-1.5 flex-1 rounded-full', i <= paso ? 'bg-white' : 'bg-white/30')}>
                <span className="sr-only">{p}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="-mt-12 px-4 pb-10">
        <div className="mx-auto flex max-w-xl flex-col gap-4 rounded-[20px] bg-superficie p-5 shadow-tarjeta">
          {paso === 0 && (
            <>
              <p className="text-[15px] text-texto2">
                Elegí desde qué mes vas a registrar. Los saldos de tus cuentas son los que tenías al empezar ese mes.
              </p>
              <Campo etiqueta="¿Cómo te llamás? (opcional)">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Eze" />}</Campo>
              <Campo etiqueta="Mes de inicio" ayuda={`Empezás en ${fmtMesLargo(`${mesInicio}-01`)}.`}>
                {(id) => <Input id={id} type="month" value={mesInicio} min="2000-01" onChange={(e) => e.target.value && setMesInicio(e.target.value)} />}
              </Campo>
              {(modoLocal || !supabase) && (
                <Aviso tono="aviso">
                  Modo local: los datos quedan solo en este dispositivo. Para sincronizar entre el celular y la compu, configurá Supabase (ver README).
                </Aviso>
              )}
              <div className="flex flex-wrap gap-2 border-t border-borde pt-4">
                <Boton variante="secundario" onClick={() => archivo.current?.click()} className="flex items-center gap-2">
                  <Upload size={18} aria-hidden /> Importar planilla o respaldo
                </Boton>
                {modoLocal && (
                  <Boton variante="secundario" onClick={probarDemo} className="flex items-center gap-2">
                    <FlaskConical size={18} aria-hidden /> Probar con datos de ejemplo
                  </Boton>
                )}
                <input ref={archivo} type="file" accept=".json,.xlsx,application/json" className="hidden" onChange={(e) => e.target.files?.[0] && void importar(e.target.files[0])} />
              </div>
            </>
          )}

          {paso === 1 && (
            <>
              <p className="text-[15px] text-texto2">
                Poné el nombre de tus cuentas y cuánto tenían al empezar {fmtMesLargo(`${mesInicio}-01`)}. Las de «ahorro» cuentan para tus metas.
              </p>
              {cuentas.map((c, i) => (
                <Bloque key={c.id} onBorrar={() => setCuentas((xs) => xs.filter((_, j) => j !== i))}>
                  <Input aria-label="Nombre de la cuenta" value={c.nombre} onChange={(e) => editarCuenta(i, { nombre: e.target.value })} placeholder="Nombre" />
                  <div className="grid grid-cols-2 gap-2">
                    <Select aria-label="Tipo" className="!pl-3 !pr-8 !bg-[right_8px_center]" value={c.tipo} onChange={(e) => editarCuenta(i, { tipo: e.target.value as Cuenta['tipo'] })}>
                      <option value="dia_a_dia">Día a día</option>
                      <option value="ahorro">Ahorro</option>
                    </Select>
                    <Segmentado
                      etiqueta="Moneda"
                      valor={c.moneda}
                      onChange={(v) => editarCuenta(i, { moneda: v })}
                      opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'US$' }]}
                    />
                  </div>
                  <label className="flex items-center gap-2">
                    <span className="w-28 shrink-0 text-[13px] font-semibold text-texto2">Saldo al empezar ({c.moneda === 'USD' ? 'US$' : '$'})</span>
                    <InputMonto valor={c.saldo_inicial} onCambio={(n) => editarCuenta(i, { saldo_inicial: n ?? 0 })} placeholder="0" />
                  </label>
                </Bloque>
              ))}
              <Boton variante="secundario" className="flex items-center justify-center gap-2" onClick={() => setCuentas((xs) => [...xs, { id: nuevoId(), nombre: '', tipo: 'dia_a_dia', moneda: 'ARS', saldo_inicial: 0, orden: xs.length, archivada: false }])}>
                <Plus size={18} aria-hidden /> Agregar cuenta
              </Boton>
            </>
          )}

          {paso === 2 && (
            <>
              <p className="text-[15px] text-texto2">
                Tus tarjetas de crédito y su día de cierre. Lo que comprás hasta el cierre se paga el mes siguiente; después, a los dos meses.
              </p>
              {tarjetas.map((t, i) => (
                <Bloque key={t.id} onBorrar={() => setTarjetas((xs) => xs.filter((_, j) => j !== i))}>
                  <div className="grid grid-cols-[1fr_110px] gap-2">
                    <Input aria-label="Nombre de la tarjeta" value={t.nombre} onChange={(e) => editarTarjeta(i, { nombre: e.target.value })} placeholder="Nombre" />
                    <Input aria-label="Día de cierre" inputMode="numeric" value={t.dia_cierre ?? ''} onChange={(e) => editarTarjeta(i, { dia_cierre: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : null })} placeholder="Cierre" />
                  </div>
                </Bloque>
              ))}
              <Boton variante="secundario" className="flex items-center justify-center gap-2" onClick={() => setTarjetas((xs) => [...xs, { id: nuevoId(), nombre: '', dia_cierre: null, orden: xs.length, archivada: false }])}>
                <Plus size={18} aria-hidden /> Agregar tarjeta
              </Boton>
            </>
          )}

          {paso === 3 && (
            <>
              <p className="text-[15px] text-texto2">
                El dólar de {fmtMesLargo(mes(hoy))} se usa para pasar tus dólares a pesos. Si querés, la app lo actualiza sola con el dólar MEP.
              </p>
              <Campo etiqueta="Dólar del mes ($ por US$)">{(id) => <InputMonto id={id} valor={dolar} onCambio={setDolar} placeholder={buscando ? 'Buscando…' : 'Ej.: 1.578'} />}</Campo>
              <div className="flex flex-wrap gap-2">
                <Chip activo={dolarAuto} onClick={() => setDolarAuto(true)}>Actualizar solo (MEP)</Chip>
                <Chip activo={!dolarAuto} onClick={() => setDolarAuto(false)}>Lo cargo yo</Chip>
                <Boton variante="texto" onClick={traerDolar} disabled={buscando}>
                  {buscando ? 'Buscando…' : 'Traer dólar MEP de hoy'}
                </Boton>
              </div>
            </>
          )}

          {error && <Aviso tono="gasto">{error}</Aviso>}

          <div className="flex gap-2 pt-2">
            {paso > 0 && (
              <Boton variante="secundario" className="h-[54px] flex-1" onClick={() => setPaso((p) => p - 1)}>
                Atrás
              </Boton>
            )}
            {paso < 3 ? (
              <Boton className="h-[54px] flex-[2] text-[17px]" onClick={siguiente}>
                Seguir
              </Boton>
            ) : (
              <Boton className="h-[54px] flex-[2] text-[17px]" onClick={terminar} disabled={guardando}>
                {guardando ? 'Guardando…' : 'Empezar'}
              </Boton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Bloque({ children, onBorrar }: { children: ReactNode; onBorrar: () => void }) {
  return (
    <div className="flex gap-2 rounded-[16px] border border-borde p-3">
      <div className="flex flex-1 flex-col gap-2">{children}</div>
      <button type="button" aria-label="Quitar" onClick={onBorrar} className="grid size-11 place-items-center rounded-full text-texto2 active:bg-segmento">
        <Trash2 size={18} aria-hidden />
      </button>
    </div>
  );
}
