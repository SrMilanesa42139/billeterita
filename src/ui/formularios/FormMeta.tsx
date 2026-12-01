import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useApp } from '../estado';
import { Campo, Input, MontoGrande, Segmentado, Select } from '../componentes';
import { Formulario, useBorrarYVolver, useGuardarYVolver } from './comun';
import { nuevoId } from '../../data/acciones';
import { validarMeta } from '../../domain/validaciones';
import type { Meta, Moneda } from '../../domain/tipos';

export function FormMeta() {
  const { calc } = useApp();
  const { ctx } = calc;
  const [params] = useSearchParams();
  const original = params.get('id') ? ctx.metas.find((m) => m.id === params.get('id')) : undefined;
  const [nombre, setNombre] = useState(original?.nombre ?? '');
  const [cuenta, setCuenta] = useState(original?.cuenta_id ?? '');
  const [moneda, setMoneda] = useState<Moneda>(original?.moneda ?? 'ARS');
  const [objetivo, setObjetivo] = useState<number | null>(original?.objetivo ?? null);
  const [fecha, setFecha] = useState(original?.fecha_limite ?? '');
  const [errores, setErrores] = useState<string[]>([]);
  const guardarYVolver = useGuardarYVolver();
  const borrarYVolver = useBorrarYVolver();

  async function guardar() {
    const fila: Meta = {
      ...(original ?? {}),
      id: original?.id ?? nuevoId(),
      nombre: nombre.trim(),
      cuenta_id: cuenta || null,
      moneda,
      objetivo: objetivo ?? 0,
      fecha_limite: fecha || null,
    };
    const errs = validarMeta(fila, ctx);
    setErrores(errs);
    if (errs.length) return;
    await guardarYVolver('metas', fila, 'Meta guardada', true);
  }

  return (
    <Formulario
      titulo={original ? 'Editar meta' : 'Nueva meta'}
      textoGuardar="Guardar meta"
      onGuardar={guardar}
      errores={errores}
      onBorrar={original ? () => void borrarYVolver('metas', original.id, 'Meta borrada') : undefined}
    >
      <Campo etiqueta="¿Para qué ahorrás?">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Viaje a Brasil" autoFocus={!original} />}</Campo>
      <Campo etiqueta="¿Dónde la juntás?" ayuda="«Todos tus ahorros» suma todas las cuentas de ahorro.">
        {(id) => (
          <Select
            id={id}
            value={cuenta}
            onChange={(e) => {
              setCuenta(e.target.value);
              const c = ctx.cuenta.get(e.target.value);
              if (c) setMoneda(c.moneda);
            }}
          >
            <option value="">Todos tus ahorros</option>
            {ctx.cuentas.filter((c) => !c.archivada || c.id === cuenta).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </Select>
        )}
      </Campo>
      <MontoGrande etiqueta="Objetivo" valor={objetivo} onCambio={setObjetivo} moneda={moneda} />
      <div className="-mt-2 flex justify-center">
        <div className="w-44">
          <Segmentado etiqueta="Moneda" valor={moneda} onChange={setMoneda} opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'US$' }]} />
        </div>
      </div>
      <Campo etiqueta="Fecha límite (opcional)" ayuda="Con fecha, la app te dice cuánto necesitás juntar por mes.">
        {(id) => <Input id={id} type="date" value={fecha} min="2000-01-01" onChange={(e) => setFecha(e.target.value)} />}
      </Campo>
    </Formulario>
  );
}
