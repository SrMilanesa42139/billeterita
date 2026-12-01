import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useApp } from '../estado';
import { Campo, Input, MontoGrande, Segmentado, Select, cx } from '../componentes';
import { Formulario, useBorrarYVolver, useGuardarYVolver } from './comun';
import { nuevoId } from '../../data/acciones';
import { fmtMes, fmtMonto } from '../../domain/dinero';
import { sumarMeses } from '../../domain/fechas';
import { NOMBRE_FRECUENCIA, caeEn, inicioFijo } from '../../domain/fijos';
import { validarFijo } from '../../domain/validaciones';
import type { Fijo, Frecuencia, Moneda } from '../../domain/tipos';

export function FormFijo() {
  const { calc } = useApp();
  const { ctx } = calc;
  const [params] = useSearchParams();
  const original = params.get('id') ? ctx.fijos.find((f) => f.id === params.get('id')) : undefined;
  const [concepto, setConcepto] = useState(original?.concepto ?? '');
  const [categoria, setCategoria] = useState(original?.categoria_id ?? '');
  const [moneda, setMoneda] = useState<Moneda>(original?.moneda ?? 'ARS');
  const [monto, setMonto] = useState<number | null>(original?.monto ?? null);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(original?.frecuencia ?? 'mensual');
  const [primerMes, setPrimerMes] = useState(original?.primer_mes?.slice(0, 7) ?? '');
  const [errores, setErrores] = useState<string[]>([]);
  const guardarYVolver = useGuardarYVolver();
  const borrarYVolver = useBorrarYVolver();

  const fila: Fijo = {
    ...(original ?? {}),
    id: original?.id ?? nuevoId(),
    concepto: concepto.trim(),
    categoria_id: categoria,
    moneda,
    monto: monto ?? 0,
    frecuencia,
    primer_mes: primerMes ? `${primerMes}-01` : null,
  };
  const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(ctx.mesActual, i + 1));
  const esIngreso = ctx.categoria.get(categoria)?.tipo === 'ingreso';

  async function guardar() {
    const errs = validarFijo(fila, ctx);
    setErrores(errs);
    if (errs.length) return;
    await guardarYVolver('fijos', fila, 'Fijo guardado', true);
  }

  return (
    <Formulario
      titulo={original ? 'Editar fijo' : 'Nuevo fijo'}
      textoGuardar="Guardar fijo"
      onGuardar={guardar}
      errores={errores}
      onBorrar={original ? () => void borrarYVolver('fijos', original.id, 'Fijo borrado') : undefined}
    >
      <p className="text-[14px] text-texto2">Lo que ya sabés que vas a cobrar o pagar (sueldo, alquiler, prepaga…). Solo se usa para la proyección.</p>
      <Campo etiqueta="Concepto">{(id) => <Input id={id} value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej.: Alquiler" autoFocus={!original} />}</Campo>
      <Campo etiqueta="Categoría">
        {(id) => (
          <Select id={id} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Elegí…</option>
            <optgroup label="Ingresos">
              {ctx.categorias.filter((c) => c.tipo === 'ingreso' && (!c.archivada || c.id === categoria)).map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </optgroup>
            <optgroup label="Gastos">
              {ctx.categorias.filter((c) => c.tipo === 'gasto' && (!c.archivada || c.id === categoria)).map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </optgroup>
          </Select>
        )}
      </Campo>
      <MontoGrande etiqueta="Monto" valor={monto} onCambio={setMonto} moneda={moneda} tono={esIngreso ? 'ingreso' : 'texto'} />
      <div className="-mt-2 flex justify-center">
        <div className="w-44">
          <Segmentado etiqueta="Moneda" valor={moneda} onChange={setMoneda} opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'US$' }]} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Campo etiqueta="Frecuencia">
          {(id) => (
            <Select id={id} value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as Frecuencia)}>
              {(Object.keys(NOMBRE_FRECUENCIA) as Frecuencia[]).map((f) => (
                <option key={f} value={f}>{NOMBRE_FRECUENCIA[f]}</option>
              ))}
            </Select>
          )}
        </Campo>
        <Campo etiqueta="Primer mes (opcional)" ayuda={primerMes ? undefined : 'Vacío = desde el mes que viene.'}>
          {(id) => <Input id={id} type="month" value={primerMes} min="2000-01" onChange={(e) => setPrimerMes(e.target.value)} />}
        </Campo>
      </div>
      <div>
        <p className="mb-2 text-[13px] font-semibold text-texto2">
          Próximos 12 meses · empieza en {fmtMes(inicioFijo(fila, ctx.mesActual))}
        </p>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
          {meses.map((m) => {
            const cae = caeEn(fila, m, ctx.mesActual);
            return (
              <div key={m} className={cx('rounded-[10px] px-2 py-1.5 text-center text-[12px] font-semibold', cae ? 'bg-info-suave text-info' : 'bg-campo text-texto2')}>
                {fmtMes(m)}
                {cae && monto ? <div className="text-[11px] font-bold tabular">{fmtMonto(monto, moneda)}</div> : null}
              </div>
            );
          })}
        </div>
      </div>
    </Formulario>
  );
}
