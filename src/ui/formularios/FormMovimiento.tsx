import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useApp } from '../estado';
import { Aviso, Campo, MontoGrande, Segmentado, Select } from '../componentes';
import { ChipsCategorias, Descripcion, Formulario, SelectorFecha, recordarCuenta, ultimaCuenta, useBorrarYVolver, useGuardarYVolver } from './comun';
import { nuevoId } from '../../data/acciones';
import { fmtARS, fmtMes, fmtMonto } from '../../domain/dinero';
import { mes, sumarDias } from '../../domain/fechas';
import { validarMovimiento } from '../../domain/validaciones';
import { avisoSaldo } from '../../domain/descubierto';
import type { Movimiento, TipoCategoria } from '../../domain/tipos';

/** Cargar gasto o ingreso (el control de arriba cambia entre los dos). */
export function FormMovimiento() {
  const { calc, hoy } = useApp();
  const { ctx, saldos } = calc;
  const [params] = useSearchParams();
  const id = params.get('id');
  const original = id ? ctx.movimientos.find((m) => m.id === id) : undefined;
  const base = original ?? (params.get('repetir') ? ctx.movimientos.find((m) => m.id === params.get('repetir')) : undefined);
  const tipoInicial: TipoCategoria = base ? (ctx.categoria.get(base.categoria_id)?.tipo ?? 'gasto') : params.get('tipo') === 'ingreso' ? 'ingreso' : 'gasto';

  const [tipo, setTipo] = useState<TipoCategoria>(tipoInicial);
  const [monto, setMonto] = useState<number | null>(base?.monto ?? null);
  const [categoria, setCategoria] = useState(base?.categoria_id ?? '');
  const cuentasActivas = ctx.cuentas.filter((c) => !c.archivada || c.id === base?.cuenta_id);
  const [cuenta, setCuenta] = useState(() => {
    if (base) return base.cuenta_id;
    const u = ultimaCuenta();
    return cuentasActivas.find((c) => c.id === u)?.id ?? cuentasActivas.find((c) => c.tipo === 'dia_a_dia')?.id ?? cuentasActivas[0]?.id ?? '';
  });
  const [fecha, setFecha] = useState(original?.fecha ?? hoy);
  const [descripcion, setDescripcion] = useState(base?.descripcion ?? '');
  const [errores, setErrores] = useState<string[]>([]);
  const guardarYVolver = useGuardarYVolver();
  const borrarYVolver = useBorrarYVolver();

  const usos = useMemo(() => {
    const desde = sumarDias(hoy, -90);
    const n = new Map<string, number>();
    for (const m of ctx.movimientos) if (m.fecha >= desde) n.set(m.categoria_id, (n.get(m.categoria_id) ?? 0) + 1);
    return n;
  }, [ctx.movimientos, hoy]);
  const categorias = ctx.categorias
    .filter((c) => c.tipo === tipo && (!c.archivada || c.id === categoria))
    .map((c) => ({ id: c.id, nombre: c.nombre, usos: usos.get(c.id) ?? 0 }));

  const cta = ctx.cuenta.get(cuenta);
  const saldo = saldos.cuentas.find((s) => s.cuenta.id === cuenta);
  const efectoOriginal =
    original && original.cuenta_id === cuenta && ctx.enPeriodo(mes(original.fecha))
      ? (ctx.categoria.get(original.categoria_id)?.tipo === 'ingreso' ? 1 : -1) * original.monto
      : 0;
  const efectoNuevo = ctx.enPeriodo(mes(fecha)) ? (tipo === 'ingreso' ? 1 : -1) * (monto ?? 0) : 0;
  const despues = saldo ? saldo.saldo - efectoOriginal + efectoNuevo : 0;
  // Solo avisa si este movimiento hace bajar el saldo (un ingreso nunca dispara el aviso).
  const aviso = saldo && efectoNuevo - efectoOriginal < 0 ? avisoSaldo(saldo.cuenta, despues) : null;
  const nombreTipo = tipo === 'ingreso' ? 'ingreso' : 'gasto';

  function cambiarTipo(t: TipoCategoria) {
    setTipo(t);
    if (ctx.categoria.get(categoria)?.tipo !== t) setCategoria('');
  }

  async function guardar() {
    const fila: Movimiento = {
      ...(original ?? {}),
      id: original?.id ?? nuevoId(),
      fecha,
      categoria_id: categoria,
      cuenta_id: cuenta,
      monto: monto ?? 0,
      descripcion: descripcion.trim() || null,
    };
    const errs = validarMovimiento(fila, ctx);
    if (ctx.categoria.get(categoria) && ctx.categoria.get(categoria)!.tipo !== tipo) errs.push('La categoría no es del tipo elegido.');
    setErrores(errs);
    if (errs.length) return;
    recordarCuenta(cuenta);
    await guardarYVolver('movimientos', fila, `${tipo === 'ingreso' ? 'Ingreso' : 'Gasto'} guardado`, !!original);
  }

  return (
    <Formulario
      titulo={original ? `Editar ${nombreTipo}` : `Nuevo ${nombreTipo}`}
      textoGuardar={`Guardar ${nombreTipo}`}
      onGuardar={guardar}
      errores={errores}
      onBorrar={original ? () => void borrarYVolver('movimientos', original.id, `${tipo === 'ingreso' ? 'Ingreso' : 'Gasto'} borrado`) : undefined}
    >
      <Segmentado
        etiqueta="Tipo"
        valor={tipo}
        onChange={cambiarTipo}
        opciones={[
          { valor: 'gasto', texto: 'Gasto', color: 'text-gasto' },
          { valor: 'ingreso', texto: 'Ingreso', color: 'text-ingreso' },
        ]}
      />
      <MontoGrande etiqueta="Monto" valor={monto} onCambio={setMonto} moneda={cta?.moneda} tono={tipo === 'ingreso' ? 'ingreso' : 'texto'} autoFocus={!base} />
      {cta?.moneda === 'USD' && (monto ?? 0) > 0 && (
        <p className="-mt-3 text-center text-[13px] font-medium text-texto2">
          = {fmtARS((monto ?? 0) * ctx.dolar(mes(fecha)))} con el dólar de {fmtMes(mes(fecha))} ({fmtARS(ctx.dolar(mes(fecha)))})
        </p>
      )}
      <ChipsCategorias categorias={categorias} valor={categoria} onCambio={setCategoria} tono={tipo === 'ingreso' ? 'ingreso' : undefined} />
      <Campo
        etiqueta={tipo === 'ingreso' ? '¿A qué cuenta entra?' : '¿De qué cuenta sale?'}
        ayuda={saldo ? `Saldo: ${fmtMonto(saldo.saldo, saldo.cuenta.moneda)} → después: ${fmtMonto(despues, saldo.cuenta.moneda)}` : undefined}
      >
        {(fid) => (
          <Select id={fid} value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
            {cuentasActivas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
                {c.moneda === 'USD' ? ' (US$)' : ''}
              </option>
            ))}
          </Select>
        )}
      </Campo>
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      <SelectorFecha valor={fecha} onCambio={setFecha} />
      <Descripcion valor={descripcion} onCambio={setDescripcion} placeholder={tipo === 'ingreso' ? 'Ej.: sueldo de noviembre' : 'Ej.: compra semanal'} />
    </Formulario>
  );
}
