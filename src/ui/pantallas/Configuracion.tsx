import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useApp, useAvisar } from '../estado';
import { Aviso, Boton, Campo, Chip, Errores, Etiqueta, Fila, Hoja, Input, InputMonto, Pantalla, Segmentado, Select, Tarjeta, Link_ } from '../componentes';
import { IconoCuenta } from './Inicio';
import { borrar, guardar, guardarFilas, nuevoId } from '../../data/acciones';
import { TIPOS_DOLAR, actualizarDolar } from '../../data/dolarApi';
import { fmtARS, fmtMes, fmtMonto } from '../../domain/dinero';
import { validarDolar } from '../../domain/validaciones';
import { tieneDescubierto } from '../../domain/descubierto';
import type { Ajustes, Categoria, Cuenta, DolarMensual, Tarjeta as TTarjeta, TipoCategoria } from '../../domain/tipos';

export function Configuracion() {
  const { datos, calc } = useApp();
  const { ctx } = calc;
  const location = useLocation();
  const [editCuenta, setEditCuenta] = useState<Cuenta | null>(null);
  const [editCat, setEditCat] = useState<Categoria | null>(null);
  const [editTarjeta, setEditTarjeta] = useState<TTarjeta | null>(null);
  const [editDolar, setEditDolar] = useState<DolarMensual | null>(null);
  const [verArchivadas, setVerArchivadas] = useState(false);

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [location.hash]);

  const usos = {
    cuenta: (id: string) =>
      ctx.movimientos.some((m) => m.cuenta_id === id) ||
      ctx.traslados.some((t) => t.desde_cuenta_id === id || t.hacia_cuenta_id === id) ||
      ctx.metas.some((m) => m.cuenta_id === id),
    categoria: (id: string) => ctx.movimientos.some((m) => m.categoria_id === id) || ctx.compras.some((c) => c.categoria_id === id) || ctx.fijos.some((f) => f.categoria_id === id),
    tarjeta: (id: string) => ctx.compras.some((c) => c.tarjeta_id === id) || ctx.traslados.some((t) => t.hacia_tarjeta_id === id),
  };
  const visibles = <T extends { archivada: boolean }>(xs: T[]) => xs.filter((x) => verArchivadas || !x.archivada);
  const dolares = [...ctx.dolares].sort((a, b) => (a.mes < b.mes ? 1 : -1));

  return (
    <Pantalla titulo="Configuración">
      <div className="flex flex-col gap-[14px]">
        <General ajustes={datos.ajustes!} />

        <Tarjeta titulo="Dólar por mes" accion={<Link_ onClick={() => setEditDolar({ id: nuevoId(), mes: ctx.mesActual, valor: ctx.dolarHoy || 0, fuente: 'manual' })}>Agregar</Link_>}>
          <span id="dolar" className="relative -top-20 block" aria-hidden />
          <DolarAuto ajustes={datos.ajustes!} />
          <p className="my-2 text-[12.5px] text-texto2">Cada mes usa su dólar; si un mes no tiene, usa el del último mes cargado. Los meses futuros usan el último.</p>
          {dolares.length === 0 ? (
            <Aviso tono="aviso">Todavía no cargaste ningún dólar.</Aviso>
          ) : (
            <div className="flex flex-col divide-y divide-borde">
              {dolares.map((d) => (
                <Fila key={d.id} onClick={() => setEditDolar(d)} titulo={fmtMes(d.mes)} sub={d.fuente === 'auto' ? 'Automático' : 'Cargado a mano'} derecha={fmtARS(d.valor)} />
              ))}
            </div>
          )}
        </Tarjeta>

        <div className="flex justify-end">
          <Chip activo={verArchivadas} onClick={() => setVerArchivadas((v) => !v)} className="!min-h-9 !text-[13px]">
            {verArchivadas ? 'Ocultar archivadas' : 'Ver archivadas'}
          </Chip>
        </div>

        <Tarjeta titulo="Cuentas" accion={<Link_ onClick={() => setEditCuenta({ id: nuevoId(), nombre: '', tipo: 'dia_a_dia', moneda: 'ARS', saldo_inicial: 0, orden: ctx.cuentas.length, archivada: false })}>Agregar</Link_>}>
          <div className="flex flex-col divide-y divide-borde">
            {visibles(ctx.cuentas).map((c) => (
              <Fila
                key={c.id}
                onClick={() => setEditCuenta(c)}
                icono={<IconoCuenta cuenta={c} />}
                titulo={c.nombre}
                sub={
                  <>
                    {c.tipo === 'ahorro' ? 'Ahorro' : 'Día a día'} · {c.moneda === 'USD' ? 'US$' : 'Pesos'} · al empezar {fmtMonto(c.saldo_inicial, c.moneda)}
                    {tieneDescubierto(c) && ` · descubierto ${fmtMonto(c.limite_descubierto!, c.moneda)}`}
                    {c.archivada && ' · archivada'}
                  </>
                }
              />
            ))}
          </div>
        </Tarjeta>

        {(['ingreso', 'gasto'] as TipoCategoria[]).map((tipo) => {
          const lista = ctx.categorias.filter((c) => c.tipo === tipo);
          return (
            <Tarjeta
              key={tipo}
              titulo={tipo === 'ingreso' ? 'Categorías de ingresos' : 'Categorías de gastos'}
              accion={<Link_ onClick={() => setEditCat({ id: nuevoId(), nombre: '', tipo, orden: (lista.at(-1)?.orden ?? (tipo === 'gasto' ? 100 : 0)) + 1, archivada: false })}>Agregar</Link_>}
            >
              <div className="flex flex-wrap gap-2">
                {visibles(lista).map((c) => (
                  <button key={c.id} type="button" onClick={() => setEditCat(c)} className="min-h-10 rounded-full border border-borde-campo bg-campo px-4 text-[14px] font-semibold">
                    {c.nombre}
                    {c.archivada && <span className="ml-1 text-texto2">(archivada)</span>}
                  </button>
                ))}
              </div>
            </Tarjeta>
          );
        })}

        <Tarjeta titulo="Tarjetas de crédito" accion={<Link_ onClick={() => setEditTarjeta({ id: nuevoId(), nombre: '', dia_cierre: null, orden: ctx.tarjetas.length, archivada: false })}>Agregar</Link_>}>
          <div className="flex flex-col divide-y divide-borde">
            {visibles(ctx.tarjetas).map((t) => (
              <Fila key={t.id} onClick={() => setEditTarjeta(t)} titulo={t.nombre} sub={`${t.dia_cierre ? `Cierra el día ${t.dia_cierre}` : 'Sin día de cierre (se toma 31)'}${t.archivada ? ' · archivada' : ''}`} />
            ))}
            {ctx.tarjetas.length === 0 && <p className="py-2 text-[14px] text-texto2">No tenés tarjetas cargadas.</p>}
          </div>
        </Tarjeta>
      </div>

      {editCuenta && <EditorCuenta cuenta={editCuenta} usada={usos.cuenta(editCuenta.id)} existe={ctx.cuenta.has(editCuenta.id)} onCerrar={() => setEditCuenta(null)} />}
      {editCat && <EditorCategoria cat={editCat} usada={usos.categoria(editCat.id)} existe={ctx.categoria.has(editCat.id)} hermanas={ctx.categorias.filter((c) => c.tipo === editCat.tipo)} onCerrar={() => setEditCat(null)} />}
      {editTarjeta && <EditorTarjeta tarjeta={editTarjeta} cuentas={ctx.cuentas} usada={usos.tarjeta(editTarjeta.id)} existe={ctx.tarjeta.has(editTarjeta.id)} onCerrar={() => setEditTarjeta(null)} />}
      {editDolar && <EditorDolar dolar={editDolar} existe={ctx.dolares.some((d) => d.id === editDolar.id)} otros={ctx.dolares} onCerrar={() => setEditDolar(null)} />}
    </Pantalla>
  );
}

function General({ ajustes }: { ajustes: Ajustes }) {
  const avisar = useAvisar();
  const [nombre, setNombre] = useState(ajustes.nombre ?? '');
  const [inicio, setInicio] = useState(ajustes.mes_inicio.slice(0, 7));
  const [prom, setProm] = useState(ajustes.meses_promedio);
  const cambiado = nombre !== (ajustes.nombre ?? '') || inicio !== ajustes.mes_inicio.slice(0, 7) || prom !== ajustes.meses_promedio;
  return (
    <Tarjeta titulo="General">
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Tu nombre">{(id) => <Input id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} />}</Campo>
        <div className="grid grid-cols-2 gap-2.5">
          <Campo etiqueta="Mes de inicio" ayuda="Los saldos al empezar son de este mes.">
            {(id) => <Input id={id} type="month" min="2000-01" value={inicio} onChange={(e) => e.target.value && setInicio(e.target.value)} />}
          </Campo>
          <Campo etiqueta="Meses para promediar" ayuda="Para proyectar y para las metas.">
            {(id) => (
              <Select id={id} value={prom} onChange={(e) => setProm(Number(e.target.value))}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'mes' : 'meses'}
                  </option>
                ))}
              </Select>
            )}
          </Campo>
        </div>
        {cambiado && (
          <Boton
            onClick={async () => {
              await guardar('ajustes', { ...ajustes, nombre: nombre.trim() || null, mes_inicio: `${inicio}-01`, meses_promedio: prom });
              avisar({ texto: 'Configuración guardada' });
            }}
          >
            Guardar cambios
          </Boton>
        )}
      </div>
    </Tarjeta>
  );
}

function DolarAuto({ ajustes }: { ajustes: Ajustes }) {
  const avisar = useAvisar();
  const auto = ajustes.dolar_auto ?? true;
  const tipo = ajustes.tipo_dolar ?? 'bolsa';
  return (
    <div className="flex flex-col gap-2 rounded-[14px] bg-campo p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Chip activo={auto} onClick={() => void guardar('ajustes', { ...ajustes, dolar_auto: true })}>
          Automático
        </Chip>
        <Chip activo={!auto} onClick={() => void guardar('ajustes', { ...ajustes, dolar_auto: false })}>
          A mano
        </Chip>
        {auto && (
          <Select aria-label="Tipo de dólar" value={tipo} onChange={(e) => void guardar('ajustes', { ...ajustes, tipo_dolar: e.target.value })} className="!h-10 !w-auto">
            {Object.entries(TIPOS_DOLAR).map(([k, v]) => (
              <option key={k} value={k}>
                Dólar {v}
              </option>
            ))}
          </Select>
        )}
      </div>
      {auto && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12.5px] text-texto2">Se actualiza solo con dolarapi.com al abrir la app (no pisa un valor cargado a mano).</p>
          <Boton
            variante="texto"
            onClick={async () => {
              const r = await actualizarDolar(tipo, true);
              avisar(r?.error ? { texto: 'No pude actualizar el dólar.', tono: 'error' } : { texto: `Dólar actualizado: ${fmtARS(r?.valor ?? 0)}` });
            }}
          >
            Actualizar ahora
          </Boton>
        </div>
      )}
    </div>
  );
}

function PieEditor({ existe, usada, archivada, onGuardar, onArchivar, onBorrar, onCerrar, errores }: {
  existe: boolean; usada: boolean; archivada: boolean; onGuardar: () => void; onArchivar: () => void; onBorrar: () => void; onCerrar: () => void; errores: string[];
}) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      <Errores errores={errores} />
      <Boton className="h-[52px]" onClick={onGuardar}>
        Guardar
      </Boton>
      {existe && (
        <div className="grid grid-cols-2 gap-2">
          <Boton variante="secundario" onClick={onArchivar}>
            {archivada ? 'Desarchivar' : 'Archivar'}
          </Boton>
          <Boton variante="peligro" onClick={onBorrar} disabled={usada} title={usada ? 'Tiene registros: archivala en vez de borrarla' : undefined}>
            Borrar
          </Boton>
        </div>
      )}
      {existe && usada && <p className="text-center text-[12.5px] text-texto2">Tiene registros: no se puede borrar, pero sí archivar (deja de aparecer en las listas y sus registros se siguen calculando).</p>}
      <Boton variante="texto" onClick={onCerrar}>
        Cancelar
      </Boton>
    </div>
  );
}

function EditorCuenta({ cuenta, usada, existe, onCerrar }: { cuenta: Cuenta; usada: boolean; existe: boolean; onCerrar: () => void }) {
  const [c, setC] = useState(cuenta);
  const [conDescubierto, setConDescubierto] = useState(tieneDescubierto(cuenta));
  const [errores, setErrores] = useState<string[]>([]);
  const avisar = useAvisar();
  const ok = async (fila: Cuenta, texto: string) => {
    const e: string[] = [];
    if (!fila.nombre.trim()) e.push('Poné un nombre.');
    if (conDescubierto && !((fila.limite_descubierto ?? 0) > 0)) e.push('Poné el límite del descubierto (mayor a 0).');
    if (e.length) return setErrores(e);
    await guardar('cuentas', { ...fila, nombre: fila.nombre.trim(), limite_descubierto: conDescubierto ? fila.limite_descubierto : null });
    avisar({ texto });
    onCerrar();
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={existe ? 'Editar cuenta' : 'Nueva cuenta'}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Nombre">{(id) => <Input id={id} value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} placeholder="Ej.: Caja de ahorro Galicia" />}</Campo>
        <Segmentado etiqueta="Tipo" valor={c.tipo} onChange={(tipo) => setC({ ...c, tipo })} opciones={[{ valor: 'dia_a_dia', texto: 'Día a día' }, { valor: 'ahorro', texto: 'Ahorro' }]} />
        {usada ? (
          <p className="text-[13px] text-texto2">Moneda: {c.moneda === 'USD' ? 'dólares' : 'pesos'} (no se puede cambiar porque tiene registros).</p>
        ) : (
          <Segmentado etiqueta="Moneda" valor={c.moneda} onChange={(moneda) => setC({ ...c, moneda })} opciones={[{ valor: 'ARS', texto: 'Pesos' }, { valor: 'USD', texto: 'Dólares' }]} />
        )}
        <Campo etiqueta="Saldo al empezar" ayuda="Lo que había al empezar el mes de inicio. Si arrancaste en descubierto, ponelo con «-» adelante.">
          {(id) => <InputMonto id={id} permitirNegativo valor={c.saldo_inicial} onCambio={(n) => setC({ ...c, saldo_inicial: n ?? 0 })} />}
        </Campo>
        <div className="flex flex-col gap-2 rounded-[14px] bg-campo p-3">
          <p className="text-[13px] font-semibold text-texto2">¿Tiene descubierto?</p>
          <Segmentado
            etiqueta="Descubierto"
            valor={conDescubierto ? 'si' : 'no'}
            onChange={(v) => setConDescubierto(v === 'si')}
            opciones={[{ valor: 'no', texto: 'No' }, { valor: 'si', texto: 'Sí' }]}
          />
          {conDescubierto ? (
            <Campo etiqueta="Límite del descubierto" ayuda="Lo que el banco te deja quedar en negativo. La app te avisa si te pasás.">
              {(id) => <InputMonto id={id} valor={c.limite_descubierto ?? null} onCambio={(n) => setC({ ...c, limite_descubierto: n })} placeholder="Ej.: 500.000" />}
            </Campo>
          ) : (
            <p className="text-[12.5px] text-texto2">Si queda en negativo, la app te avisa (pero te deja guardar).</p>
          )}
        </div>
      </div>
      <PieEditor
        existe={existe}
        usada={usada}
        archivada={c.archivada}
        errores={errores}
        onGuardar={() => void ok(c, 'Cuenta guardada')}
        onArchivar={() => void ok({ ...c, archivada: !c.archivada }, c.archivada ? 'Cuenta desarchivada' : 'Cuenta archivada')}
        onBorrar={async () => {
          await borrar('cuentas', c.id);
          avisar({ texto: 'Cuenta borrada' });
          onCerrar();
        }}
        onCerrar={onCerrar}
      />
    </Hoja>
  );
}

function EditorCategoria({ cat, usada, existe, hermanas, onCerrar }: { cat: Categoria; usada: boolean; existe: boolean; hermanas: Categoria[]; onCerrar: () => void }) {
  const [c, setC] = useState(cat);
  const [errores, setErrores] = useState<string[]>([]);
  const avisar = useAvisar();
  const ok = async (fila: Categoria, texto: string) => {
    if (!fila.nombre.trim()) return setErrores(['Poné un nombre.']);
    if (hermanas.some((h) => h.id !== fila.id && h.nombre.trim().toLowerCase() === fila.nombre.trim().toLowerCase())) return setErrores(['Ya hay una categoría con ese nombre.']);
    await guardar('categorias', { ...fila, nombre: fila.nombre.trim() });
    avisar({ texto });
    onCerrar();
  };
  const mover = async (d: -1 | 1) => {
    const orden = [...hermanas].sort((a, b) => a.orden - b.orden);
    const i = orden.findIndex((x) => x.id === c.id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= orden.length) return;
    [orden[i], orden[j]] = [orden[j], orden[i]];
    const base = orden[0].orden < 100 && c.tipo === 'gasto' ? 100 : Math.min(...orden.map((x) => x.orden));
    await guardarFilas('categorias', orden.map((x, k) => ({ ...x, orden: base + k })));
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={existe ? 'Editar categoría' : 'Nueva categoría'} sub={c.tipo === 'ingreso' ? 'De ingreso' : 'De gasto'}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Nombre" ayuda={existe ? 'Podés renombrarla: los registros cargados no se pierden.' : undefined}>
          {(id) => <Input id={id} value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} />}
        </Campo>
        {existe && (
          <div className="flex items-center gap-2">
            <span className="flex-1 text-[13px] font-semibold text-texto2">Orden en las listas</span>
            <Boton variante="secundario" aria-label="Subir" onClick={() => void mover(-1)}>
              <ArrowUp size={18} aria-hidden />
            </Boton>
            <Boton variante="secundario" aria-label="Bajar" onClick={() => void mover(1)}>
              <ArrowDown size={18} aria-hidden />
            </Boton>
          </div>
        )}
        {c.archivada && <Etiqueta>Archivada</Etiqueta>}
      </div>
      <PieEditor
        existe={existe}
        usada={usada}
        archivada={c.archivada}
        errores={errores}
        onGuardar={() => void ok(c, 'Categoría guardada')}
        onArchivar={() => void ok({ ...c, archivada: !c.archivada }, c.archivada ? 'Categoría desarchivada' : 'Categoría archivada')}
        onBorrar={async () => {
          await borrar('categorias', c.id);
          avisar({ texto: 'Categoría borrada' });
          onCerrar();
        }}
        onCerrar={onCerrar}
      />
    </Hoja>
  );
}

function EditorTarjeta({ tarjeta, usada, existe, onCerrar, cuentas }: { tarjeta: TTarjeta; usada: boolean; existe: boolean; onCerrar: () => void; cuentas: Cuenta[] }) {
  const [t, setT] = useState(tarjeta);
  const [errores, setErrores] = useState<string[]>([]);
  const avisar = useAvisar();
  const ok = async (fila: TTarjeta, texto: string) => {
    const e: string[] = [];
    if (!fila.nombre.trim()) e.push('Poné un nombre.');
    if (fila.dia_cierre != null && (fila.dia_cierre < 1 || fila.dia_cierre > 31)) e.push('El día de cierre va de 1 a 31.');
    if (e.length) return setErrores(e);
    await guardar('tarjetas', { ...fila, nombre: fila.nombre.trim() });
    avisar({ texto });
    onCerrar();
  };
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={existe ? 'Editar tarjeta' : 'Nueva tarjeta'}>
      <div className="grid grid-cols-[1fr_120px] gap-2.5">
        <Campo etiqueta="Nombre">{(id) => <Input id={id} value={t.nombre} onChange={(e) => setT({ ...t, nombre: e.target.value })} placeholder="Ej.: Visa" />}</Campo>
        <Campo etiqueta="Día de cierre">
          {(id) => <Input id={id} inputMode="numeric" value={t.dia_cierre ?? ''} onChange={(e) => setT({ ...t, dia_cierre: e.target.value ? Number(e.target.value.replace(/\D/g, '').slice(0, 2)) : null })} />}
        </Campo>
      </div>
      <p className="mt-2 text-[12.5px] text-texto2">Compras hasta el día de cierre: 1ª cuota el mes siguiente. Después: a los dos meses.</p>
      <Campo etiqueta="Se debita de" ayuda="La cuenta que usa «Cuota debitada». Igual te pide confirmar cada vez." className="mt-3">
        {(id) => (
          <Select id={id} value={t.cuenta_debito_id ?? ''} onChange={(e) => setT({ ...t, cuenta_debito_id: e.target.value || null })}>
            <option value="">Elegir cada vez</option>
            {cuentas.filter((c) => !c.archivada || c.id === t.cuenta_debito_id).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
                {c.moneda === 'USD' ? ' (US$)' : ''}
              </option>
            ))}
          </Select>
        )}
      </Campo>
      <PieEditor
        existe={existe}
        usada={usada}
        archivada={t.archivada}
        errores={errores}
        onGuardar={() => void ok(t, 'Tarjeta guardada')}
        onArchivar={() => void ok({ ...t, archivada: !t.archivada }, t.archivada ? 'Tarjeta desarchivada' : 'Tarjeta archivada')}
        onBorrar={async () => {
          await borrar('tarjetas', t.id);
          avisar({ texto: 'Tarjeta borrada' });
          onCerrar();
        }}
        onCerrar={onCerrar}
      />
    </Hoja>
  );
}

function EditorDolar({ dolar, existe, otros, onCerrar }: { dolar: DolarMensual; existe: boolean; otros: DolarMensual[]; onCerrar: () => void }) {
  const [d, setD] = useState(dolar);
  const [errores, setErrores] = useState<string[]>([]);
  const avisar = useAvisar();
  return (
    <Hoja abierta onCerrar={onCerrar} titulo={existe ? 'Editar dólar' : 'Cargar dólar'} sub="Pesos por cada dólar, para ese mes.">
      <div className="grid grid-cols-2 gap-2.5">
        <Campo etiqueta="Mes">{(id) => <Input id={id} type="month" min="2000-01" value={d.mes.slice(0, 7)} onChange={(e) => e.target.value && setD({ ...d, mes: `${e.target.value}-01` })} />}</Campo>
        <Campo etiqueta="Valor">{(id) => <InputMonto id={id} valor={d.valor || null} onCambio={(n) => setD({ ...d, valor: n ?? 0 })} />}</Campo>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <Errores errores={errores} />
        <Boton
          className="h-[52px]"
          onClick={async () => {
            const e = validarDolar(d);
            const repetido = otros.find((o) => o.id !== d.id && o.mes === d.mes);
            if (e.length) return setErrores(e);
            // Un solo dólar por mes: si ya había otro para ese mes, se reemplaza.
            if (repetido) await borrar('dolar_mensual', repetido.id);
            await guardar('dolar_mensual', { ...d, fuente: 'manual' });
            avisar({ texto: 'Dólar guardado' });
            onCerrar();
          }}
        >
          Guardar
        </Boton>
        {existe && (
          <Boton
            variante="peligro"
            onClick={async () => {
              await borrar('dolar_mensual', d.id);
              avisar({ texto: 'Dólar borrado' });
              onCerrar();
            }}
          >
            Borrar
          </Boton>
        )}
        <Boton variante="texto" onClick={onCerrar}>
          Cancelar
        </Boton>
      </div>
      {existe && (
        <Aviso tono="info" className="mt-2">
          Si lo cambiás a mano, la actualización automática no lo va a pisar (salvo que toques «Actualizar ahora»).
        </Aviso>
      )}
    </Hoja>
  );
}
