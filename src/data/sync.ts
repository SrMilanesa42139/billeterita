// Sincronización con Supabase (especificación §6).
// Escribir: se aplica en Dexie y se encola en el outbox. Push con upsert; borrar = poner deleted_at.
// Leer: por tabla, las filas con updated_at ≥ último visto (incluidas las borradas). Gana la última escritura.

import { db, guardarMeta, leerMeta, tabla, type Pendiente } from './db';
import { supabase } from './supabase';
import { TABLAS, type Base, type NombreTabla } from '../domain/tipos';

export type EstadoSync = 'local' | 'al_dia' | 'sincronizando' | 'pendientes' | 'sin_conexion' | 'error';

export interface InfoSync {
  estado: EstadoSync;
  ultimo: string | null;
  error: string | null;
  /** true cuando ya se hizo al menos una descarga completa en este dispositivo. */
  descargado: boolean;
}

let info: InfoSync = { estado: supabase ? 'al_dia' : 'local', ultimo: null, error: null, descargado: !supabase };
const oyentes = new Set<() => void>();

function set(parcial: Partial<InfoSync>) {
  info = { ...info, ...parcial };
  oyentes.forEach((f) => f());
}

export const syncStore = {
  get: () => info,
  subscribe: (f: () => void) => {
    oyentes.add(f);
    return () => oyentes.delete(f);
  },
};

const PAGINA = 1000;
// Columnas que maneja el servidor: no se envían.
const SOLO_SERVIDOR = new Set(['user_id', 'updated_at']);

function limpiar(fila: Base): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fila)) if (!SOLO_SERVIDOR.has(k) && v !== undefined) out[k] = v;
  return out;
}

/** Errores de datos (no de red): reintentar no sirve. */
const esErrorDeDatos = (code?: string) => !!code && /^(22|23|42)/.test(code);

async function push(): Promise<void> {
  if (!supabase) return;
  const pendientes = await db.outbox.orderBy('n').toArray();
  if (!pendientes.length) return;
  // Respetar el orden de las tablas (claves foráneas): primero categorías, cuentas y tarjetas.
  for (const t of TABLAS) {
    const grupo = pendientes.filter((p) => p.tabla === t);
    if (!grupo.length) continue;
    const { error } = await supabase.from(t).upsert(grupo.map((p) => limpiar(p.fila)));
    if (!error) {
      await quitarDelOutbox(grupo);
      continue;
    }
    if (!esErrorDeDatos(error.code)) throw error;
    // Uno por uno, para no trabar todo por una fila rechazada.
    for (const p of grupo) {
      const r = await supabase.from(t).upsert(limpiar(p.fila));
      if (!r.error) await quitarDelOutbox([p]);
      else if (esErrorDeDatos(r.error.code)) {
        const rechazados = (await leerMeta<unknown[]>('rechazados')) ?? [];
        await guardarMeta('rechazados', [...rechazados, { tabla: t, fila: p.fila, error: r.error.message, fecha: new Date().toISOString() }].slice(-50));
        await quitarDelOutbox([p]);
        // Un dólar duplicado para el mismo mes (cargado en dos dispositivos): se descarta el local.
        if (t === 'dolar_mensual') await tabla(t).delete(p.id);
      } else throw r.error;
    }
  }
}

/** Quita del outbox solo si no hubo un cambio más nuevo de la misma fila mientras se enviaba. */
async function quitarDelOutbox(enviados: Pendiente[]) {
  await db.transaction('rw', db.outbox, async () => {
    for (const p of enviados) {
      const actual = await db.outbox.where('[tabla+id]').equals([p.tabla, p.id]).first();
      if (actual && actual.n === p.n) await db.outbox.delete(p.n!);
    }
  });
}

async function pull(): Promise<void> {
  if (!supabase) return;
  for (const t of TABLAS) {
    const clave = `pull:${t}`;
    const desde = (await leerMeta<string>(clave)) ?? '1970-01-01T00:00:00Z';
    let max = desde;
    for (let offset = 0; ; offset += PAGINA) {
      const { data, error } = await supabase
        .from(t)
        .select('*')
        .gte('updated_at', desde)
        .order('updated_at', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + PAGINA - 1);
      if (error) throw error;
      const filas = (data ?? []) as Base[];
      if (filas.length) await aplicarRemotas(t, filas);
      for (const f of filas) if (f.updated_at && f.updated_at > max) max = f.updated_at;
      if (filas.length < PAGINA) break;
    }
    await guardarMeta(clave, max);
  }
}

async function aplicarRemotas(t: NombreTabla, filas: Base[]) {
  await db.transaction('rw', tabla(t), db.outbox, async () => {
    for (const f of filas) {
      // Si hay un cambio local sin enviar de esa fila, gana el local (se enviará después).
      const pendiente = await db.outbox.where('[tabla+id]').equals([t, f.id]).count();
      if (!pendiente) await tabla(t).put(f);
    }
  });
}

let enCurso: Promise<void> | null = null;
let otraVez = false;

/** Envía lo pendiente y trae lo nuevo. Si ya hay una sincronización en curso, encola otra. */
export function sincronizar(): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (enCurso) {
    otraVez = true;
    return enCurso;
  }
  enCurso = (async () => {
    do {
      otraVez = false;
      if (!navigator.onLine) {
        set({ estado: 'sin_conexion' });
        break;
      }
      const { data } = await supabase.auth.getSession();
      if (!data.session) break;
      set({ estado: 'sincronizando' });
      try {
        await push();
        await pull();
        await push();
        const quedan = await db.outbox.count();
        await guardarMeta('descargado', true);
        set({ estado: quedan ? 'pendientes' : 'al_dia', ultimo: new Date().toISOString(), error: null, descargado: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : (e as { message?: string })?.message ?? String(e);
        const sinRed = !navigator.onLine || /fetch|network|Failed to fetch|Load failed/i.test(msg);
        set({ estado: sinRed ? 'sin_conexion' : 'error', error: sinRed ? null : msg });
        break;
      }
    } while (otraVez);
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

let temporizador: ReturnType<typeof setTimeout> | undefined;
/** Sincroniza un ratito después de un cambio (agrupa varios cambios seguidos). */
export function programarSync(ms = 1200) {
  if (!supabase) return;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => void sincronizar(), ms);
}

let iniciado = false;
/** Engancha los disparadores: al volver a primer plano, al recuperar conexión y cada 2,5 minutos. */
export function iniciarSyncAutomatica(): () => void {
  if (!supabase || iniciado) return () => {};
  iniciado = true;
  void leerMeta<boolean>('descargado').then((d) => d && set({ descargado: true }));
  const alVolver = () => document.visibilityState === 'visible' && void sincronizar();
  const alConectar = () => void sincronizar();
  const alDesconectar = () => set({ estado: 'sin_conexion' });
  document.addEventListener('visibilitychange', alVolver);
  window.addEventListener('online', alConectar);
  window.addEventListener('offline', alDesconectar);
  const intervalo = setInterval(() => document.visibilityState === 'visible' && void sincronizar(), 150_000);
  void sincronizar();
  return () => {
    iniciado = false;
    document.removeEventListener('visibilitychange', alVolver);
    window.removeEventListener('online', alConectar);
    window.removeEventListener('offline', alDesconectar);
    clearInterval(intervalo);
  };
}

/** Para pantallas: marca el estado como "descargado" en modo local. */
export function marcarDescargado() {
  set({ descargado: true });
}
