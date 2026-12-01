// Escrituras de la app: se aplican al instante en la copia local y se encolan para Supabase.

import { db, tabla } from './db';
import { programarSync } from './sync';
import { supabase } from './supabase';
import type { Base, Datos, NombreTabla } from '../domain/tipos';
import { TABLAS } from '../domain/tipos';

export const nuevoId = (): string => crypto.randomUUID();

const ahora = () => new Date().toISOString();

/** Guarda (crea o reemplaza) filas de una tabla. Devuelve las versiones anteriores (para «Deshacer»). */
export async function guardarFilas<T extends Base>(nombre: NombreTabla, filas: T[]): Promise<(T | undefined)[]> {
  const t = tabla(nombre);
  const momento = ahora();
  const anteriores: (T | undefined)[] = [];
  await db.transaction('rw', t, db.outbox, async () => {
    for (const fila of filas) {
      const anterior = (await t.get(fila.id)) as T | undefined;
      anteriores.push(anterior);
      const f = { ...anterior, ...fila, created_at: anterior?.created_at ?? fila.created_at ?? momento, updated_at: momento } as T;
      await t.put(f);
      if (supabase) {
        await db.outbox.where('[tabla+id]').equals([nombre, f.id]).delete();
        await db.outbox.add({ tabla: nombre, id: f.id, fila: f });
      }
    }
  });
  programarSync();
  return anteriores;
}

export async function guardar<T extends Base>(nombre: NombreTabla, fila: T): Promise<T | undefined> {
  return (await guardarFilas(nombre, [fila]))[0];
}

/** Borrado lógico (pone deleted_at): así el borrado también se sincroniza. */
export async function borrar(nombre: NombreTabla, id: string): Promise<Base | undefined> {
  const anterior = await tabla(nombre).get(id);
  if (!anterior) return undefined;
  await guardar(nombre, { ...anterior, deleted_at: ahora() });
  return anterior;
}

/** Restaura una versión anterior (o borra si no existía): para «Deshacer». */
export async function deshacer(nombre: NombreTabla, id: string, anterior: Base | undefined): Promise<void> {
  if (anterior) await guardar(nombre, { ...anterior, deleted_at: anterior.deleted_at ?? null });
  else await borrar(nombre, id);
}

/** Lee todos los datos locales (incluye borrados; el motor los filtra). */
export async function leerDatos(): Promise<Datos> {
  const [ajustes, categorias, cuentas, tarjetas, dolar_mensual, debitos_cuenta, movimientos, compras_tarjeta, traslados, fijos, metas] =
    await Promise.all([
      db.ajustes.toArray(),
      db.categorias.toArray(),
      db.cuentas.toArray(),
      db.tarjetas.toArray(),
      db.dolar_mensual.toArray(),
      db.debitos_cuenta.toArray(),
      db.movimientos.toArray(),
      db.compras_tarjeta.toArray(),
      db.traslados.toArray(),
      db.fijos.toArray(),
      db.metas.toArray(),
    ]);
  return {
    ajustes: ajustes.filter((a) => !a.deleted_at).sort((a, b) => (a.updated_at ?? '') < (b.updated_at ?? '') ? 1 : -1)[0] ?? null,
    categorias, cuentas, tarjetas, dolar_mensual, debitos_cuenta, movimientos, compras_tarjeta, traslados, fijos, metas,
  };
}

/**
 * Reemplaza todos los datos por los importados (respaldo JSON o planilla).
 * Lo que no viene en la importación se marca como borrado; los ajustes conservan su id
 * (hay una sola fila de ajustes por usuario).
 */
export async function reemplazarTodo(nuevos: Datos): Promise<void> {
  const actuales = await leerDatos();
  for (const t of TABLAS) {
    if (t === 'ajustes') {
      if (nuevos.ajustes) {
        const id = actuales.ajustes?.id ?? nuevos.ajustes.id ?? nuevoId();
        await guardar('ajustes', { ...nuevos.ajustes, id, deleted_at: null, user_id: undefined });
      }
      continue;
    }
    // Los respaldos viejos pueden no traer alguna tabla nueva (por ejemplo, débitos de cuenta).
    const filas = ((nuevos[t] ?? []) as Base[]).map((f) => ({ ...f, deleted_at: null, user_id: undefined }));
    const ids = new Set(filas.map((f) => f.id));
    const aBorrar = (actuales[t] as Base[]).filter((f) => !f.deleted_at && !ids.has(f.id)).map((f) => ({ ...f, deleted_at: ahora() }));
    await guardarFilas(t, [...filas, ...aBorrar]);
  }
}

/** Quita las filas borradas y campos internos: para exportar un respaldo legible. */
export function datosParaExportar(d: Datos): Datos {
  const vivos = <T extends Base>(xs: T[]) =>
    xs.filter((x) => !x.deleted_at).map(({ user_id: _u, deleted_at: _d, ...resto }) => resto as T);
  return {
    ajustes: d.ajustes ? (({ user_id: _u, deleted_at: _d, ...r }) => r)(d.ajustes) : null,
    categorias: vivos(d.categorias),
    cuentas: vivos(d.cuentas),
    tarjetas: vivos(d.tarjetas),
    dolar_mensual: vivos(d.dolar_mensual),
    debitos_cuenta: vivos(d.debitos_cuenta ?? []),
    movimientos: vivos(d.movimientos),
    compras_tarjeta: vivos(d.compras_tarjeta),
    traslados: vivos(d.traslados),
    fijos: vivos(d.fijos),
    metas: vivos(d.metas),
  };
}
