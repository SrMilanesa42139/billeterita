import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useApp } from '../estado';
import { Campo, Input, MontoGrande, Select } from '../componentes';
import { ChipsCategorias, Descripcion, Formulario, useBorrarYVolver, useGuardarYVolver } from './comun';
import { nuevoId } from '../../data/acciones';
import { fmtMes } from '../../domain/dinero';
import { sumarMeses } from '../../domain/fechas';
import { fechaDebito } from '../../domain/debitos';
import { validarDebito } from '../../domain/validaciones';
import type { DebitoCuenta } from '../../domain/tipos';

/** Alta o edición de un débito automático de cuenta (luz, gas, seguro…). */
export function FormDebito() {
  const { calc } = useApp();
  const { ctx } = calc;
  const [params] = useSearchParams();
  const original = params.get('id') ? ctx.debitos.find((d) => d.id === params.get('id')) : undefined;
  const cuentas = ctx.cuentas.filter((c) => !c.archivada || c.id === original?.cuenta_id);
  const [descripcion, setDescripcion] = useState(original?.descripcion ?? '');
  const [monto, setMonto] = useState<number | null>(original?.monto ?? null);
  const [categoria, setCategoria] = useState(original?.categoria_id ?? '');
  const [cuenta, setCuenta] = useState(original?.cuenta_id ?? cuentas.find((c) => c.tipo === 'dia_a_dia')?.id ?? cuentas[0]?.id ?? '');
  const [dia, setDia] = useState(original?.dia ? String(original.dia) : '');
  const [desde, setDesde] = useState((original?.desde ?? ctx.mesActual).slice(0, 7));
  const [fin, setFin] = useState(original?.fin?.slice(0, 7) ?? '');
  const [errores, setErrores] = useState<string[]>([]);
  const guardarYVolver = useGuardarYVolver();
  const borrarYVolver = useBorrarYVolver();

  const usos = useMemo(() => {
    const n = new Map<string, number>();
    for (const m of ctx.movimientos) n.set(m.categoria_id, (n.get(m.categoria_id) ?? 0) + 1);
    return n;
  }, [ctx.movimientos]);
  const categorias = ctx.categorias
    .filter((c) => c.tipo === 'gasto' && (!c.archivada || c.id === categoria))
    .map((c) => ({ id: c.id, nombre: c.nombre, usos: usos.get(c.id) ?? 0 }));
  const cta = ctx.cuenta.get(cuenta);

  const fila: DebitoCuenta = {
    ...(original ?? {}),
    id: original?.id ?? nuevoId(),
    descripcion: descripcion.trim(),
    categoria_id: categoria,
    cuenta_id: cuenta,
    monto: monto ?? 0,
    dia: dia ? Number(dia) : null,
    desde: `${desde}-01`,
    fin: fin ? `${fin}-01` : null,
  };
  const proximas = Array.from({ length: 3 }, (_, i) => sumarMeses(ctx.mesActual, i)).filter((m) => m >= fila.desde && (!fila.fin || m <= fila.fin));

  async function guardar() {
    const errs = validarDebito(fila, ctx);
    setErrores(errs);
    if (errs.length) return;
    await guardarYVolver('debitos_cuenta', fila, 'Débito automático guardado', true);
  }

  return (
    <Formulario
      titulo={original ? 'Editar débito automático' : 'Débito automático'}
      textoGuardar="Guardar débito automático"
      onGuardar={guardar}
      errores={errores}
      onBorrar={original ? () => void borrarYVolver('debitos_cuenta', original.id, 'Débito borrado') : undefined}
    >
      <p className="text-[14px] text-texto2">
        Lo que el banco te debita solo de una cuenta todos los meses (luz, gas, seguro…). No descuenta nada hasta que tocás «Debitado».
      </p>
      <MontoGrande etiqueta="Monto por mes" valor={monto} onCambio={setMonto} moneda={cta?.moneda} autoFocus={!original} />
      <Descripcion etiqueta="¿Qué es?" valor={descripcion} onCambio={setDescripcion} placeholder="Ej.: Luz" />
      <ChipsCategorias categorias={categorias} valor={categoria} onCambio={setCategoria} />
      <Campo etiqueta="¿De qué cuenta se debita?">
        {(id) => (
          <Select id={id} value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
            {cuentas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
                {c.moneda === 'USD' ? ' (US$)' : ''}
              </option>
            ))}
          </Select>
        )}
      </Campo>
      <Campo etiqueta="Día de débito (opcional)" ayuda="Con día, te avisa el día anterior y el día del débito. Si el mes es más corto, cae el último día.">
        {(id) => (
          <Input id={id} inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="Ej.: 10" />
        )}
      </Campo>
      <div className="grid grid-cols-2 gap-2.5">
        <Campo etiqueta="Desde">{(id) => <Input id={id} type="month" min="2000-01" value={desde} onChange={(e) => e.target.value && setDesde(e.target.value)} />}</Campo>
        <Campo etiqueta="Hasta (opcional)" ayuda={fin ? undefined : 'Vacío = sigue.'}>
          {(id) => <Input id={id} type="month" min="2000-01" value={fin} onChange={(e) => setFin(e.target.value)} />}
        </Campo>
      </div>
      {proximas.length > 0 && fila.dia && (
        <p className="text-[13px] font-medium text-texto2">
          Próximos débitos: {proximas.map((m) => `${fechaDebito(fila, m)!.slice(8, 10)}/${m.slice(5, 7)}`).join(' · ')}
          {fila.fin ? ` · hasta ${fmtMes(fila.fin)}` : ''}
        </p>
      )}
    </Formulario>
  );
}
