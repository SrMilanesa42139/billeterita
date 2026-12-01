import Dexie, { type Table } from 'dexie';
import type {
  Ajustes, Categoria, CompraTarjeta, Cuenta, DebitoCuenta, DolarMensual, Fijo, Meta, Movimiento, NombreTabla, Tarjeta, Traslado, Base,
} from '../domain/tipos';
import { TABLAS } from '../domain/tipos';

/** Cambio pendiente de enviar a Supabase ("outbox"). */
export interface Pendiente {
  n?: number;
  tabla: NombreTabla;
  id: string;
  fila: Base;
}

export interface MetaLocal {
  clave: string;
  valor: unknown;
}

/** Copia local de todas las tablas en IndexedDB + cola de cambios. */
class BaseLocal extends Dexie {
  ajustes!: Table<Ajustes, string>;
  categorias!: Table<Categoria, string>;
  cuentas!: Table<Cuenta, string>;
  tarjetas!: Table<Tarjeta, string>;
  dolar_mensual!: Table<DolarMensual, string>;
  debitos_cuenta!: Table<DebitoCuenta, string>;
  movimientos!: Table<Movimiento, string>;
  compras_tarjeta!: Table<CompraTarjeta, string>;
  traslados!: Table<Traslado, string>;
  fijos!: Table<Fijo, string>;
  metas!: Table<Meta, string>;
  outbox!: Table<Pendiente, number>;
  meta!: Table<MetaLocal, string>;

  constructor() {
    super('billeterita');
    this.version(1).stores({
      ajustes: 'id',
      categorias: 'id',
      cuentas: 'id',
      tarjetas: 'id',
      dolar_mensual: 'id, mes',
      movimientos: 'id, fecha',
      compras_tarjeta: 'id, fecha',
      traslados: 'id, fecha',
      fijos: 'id',
      metas: 'id',
      outbox: '++n, [tabla+id]',
      meta: 'clave',
    });
    // v2: débitos automáticos de cuenta.
    this.version(2).stores({ debitos_cuenta: 'id' });
  }
}

export const db = new BaseLocal();

export function tabla(nombre: NombreTabla): Table<Base, string> {
  return db.table(nombre);
}

export async function leerMeta<T>(clave: string): Promise<T | undefined> {
  return (await db.meta.get(clave))?.valor as T | undefined;
}

export async function guardarMeta(clave: string, valor: unknown): Promise<void> {
  await db.meta.put({ clave, valor });
}

/** Borra la copia local (al cerrar sesión o al cambiar de usuario). */
export async function vaciarBaseLocal(): Promise<void> {
  await db.transaction('rw', [...TABLAS.map((t) => db.table(t)), db.outbox, db.meta], async () => {
    await Promise.all([...TABLAS.map((t) => db.table(t).clear()), db.outbox.clear(), db.meta.clear()]);
  });
}
