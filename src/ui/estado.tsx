// Estado global de la UI: datos locales en vivo, cálculo, hoja de carga y avisos.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { leerDatos } from '../data/acciones';
import { syncStore } from '../data/sync';
import { calcularTodo, type Calculo } from '../domain';
import type { Datos } from '../domain/tipos';
import { hoyLocal } from '../domain/fechas';

/** Fecha de hoy; se actualiza al volver a la app (por si cambió el día). */
export function useHoy(): string {
  const [hoy, setHoy] = useState(hoyLocal);
  useEffect(() => {
    const revisar = () => setHoy((h) => (h === hoyLocal() ? h : hoyLocal()));
    document.addEventListener('visibilitychange', revisar);
    const t = setInterval(revisar, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', revisar);
      clearInterval(t);
    };
  }, []);
  return hoy;
}

interface ValorApp {
  datos: Datos;
  calc: Calculo;
  hoy: string;
  hojaAbierta: boolean;
  abrirHoja: () => void;
  cerrarHoja: () => void;
}

const Ctx = createContext<ValorApp | null>(null);

export function ProveedorDatos({ datos, children }: { datos: Datos; children: ReactNode }) {
  const hoy = useHoy();
  const calc = useMemo(() => calcularTodo(datos, hoy), [datos, hoy]);
  const [hojaAbierta, setHoja] = useState(false);
  const abrirHoja = useCallback(() => setHoja(true), []);
  const cerrarHoja = useCallback(() => setHoja(false), []);
  const valor = useMemo(() => ({ datos, calc, hoy, hojaAbierta, abrirHoja, cerrarHoja }), [datos, calc, hoy, hojaAbierta, abrirHoja, cerrarHoja]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useApp(): ValorApp {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera del proveedor');
  return v;
}

/** Todos los datos locales, en vivo (se recalcula al cambiar cualquier tabla). */
export function useDatosLocales(): Datos | undefined {
  return useLiveQuery(leerDatos, []);
}

export function useSync() {
  const info = useSyncExternalStore(syncStore.subscribe, syncStore.get);
  const pendientes = useLiveQuery(() => db.outbox.count(), [], 0);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return { ...info, pendientes, online };
}

// ---------- Avisos (toasts) con «Deshacer» ----------

interface Aviso {
  id: number;
  texto: string;
  accion?: { texto: string; hacer: () => void | Promise<void> };
  tono?: 'normal' | 'error';
}

const AvisosCtx = createContext<(a: Omit<Aviso, 'id'>) => void>(() => {});

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const n = useRef(0);
  const avisar = useCallback((a: Omit<Aviso, 'id'>) => {
    const id = ++n.current;
    setAvisos((xs) => [...xs.slice(-2), { ...a, id }]);
    setTimeout(() => setAvisos((xs) => xs.filter((x) => x.id !== id)), a.accion ? 6000 : 3500);
  }, []);
  return (
    <AvisosCtx.Provider value={avisar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(104px+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
        {avisos.map((a) => (
          <div
            key={a.id}
            className={`animar-toast pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-semibold text-white shadow-lg ${a.tono === 'error' ? 'bg-gasto' : 'bg-[#0f172a] dark:bg-[#26324d]'}`}
          >
            <span className="flex-1">{a.texto}</span>
            {a.accion && (
              <button
                className="min-h-11 rounded-lg px-2 font-bold text-[#9db8ff]"
                onClick={() => {
                  void a.accion!.hacer();
                  setAvisos((xs) => xs.filter((x) => x.id !== a.id));
                }}
              >
                {a.accion.texto}
              </button>
            )}
          </div>
        ))}
      </div>
    </AvisosCtx.Provider>
  );
}

export const useAvisar = () => useContext(AvisosCtx);
