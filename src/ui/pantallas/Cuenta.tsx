import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSync, useAvisar } from '../estado';
import { Aviso, Boton, Confirmar, Pantalla, Tarjeta } from '../componentes';
import { supabase } from '../../data/supabase';
import { sincronizar } from '../../data/sync';
import { db, vaciarBaseLocal } from '../../data/db';
import { haceCuanto } from '../../data/dolarApi';
import { PanelNotificaciones } from './Debitos';

declare const __APP_VERSION__: string;

export function CuentaPantalla() {
  const sync = useSync();
  const avisar = useAvisar();
  const [email, setEmail] = useState<string | null>(null);
  const [salir, setSalir] = useState(false);
  const [borrarLocal, setBorrarLocal] = useState(false);
  const rechazados = useLiveQuery(() => db.meta.get('rechazados').then((m) => (m?.valor as { tabla: string; error: string; fecha: string }[] | undefined) ?? []), [], []);

  useEffect(() => {
    void supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  async function buscarActualizacion() {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) return avisar({ texto: 'La app no está instalada como PWA en este navegador.' });
    await reg.update();
    avisar({ texto: reg.waiting || reg.installing ? 'Hay una versión nueva: tocá «Actualizar» arriba.' : 'Ya tenés la última versión.' });
  }

  const estado = {
    local: 'Modo local (sin sincronizar)',
    al_dia: 'Al día',
    sincronizando: 'Sincronizando…',
    pendientes: 'Con cambios pendientes',
    sin_conexion: 'Sin conexión',
    error: 'Error al sincronizar',
  }[sync.estado];

  return (
    <Pantalla titulo="Cuenta">
      <div className="flex flex-col gap-[14px]">
        <Tarjeta titulo="Sesión">
          {supabase ? (
            <>
              <p className="text-[15px]">
                <span className="text-texto2">Email: </span>
                <b>{email ?? '…'}</b>
              </p>
              <Boton variante="secundario" className="mt-3 w-full" onClick={() => setSalir(true)}>
                Cerrar sesión
              </Boton>
            </>
          ) : (
            <Aviso tono="aviso">
              Modo local: no hay cuenta. Los datos viven solo en este navegador. Para usar la app en el celular y en la compu con los mismos datos, configurá Supabase (ver README) y exportá un respaldo para pasarlos.
            </Aviso>
          )}
        </Tarjeta>

        {supabase && (
          <Tarjeta titulo="Sincronización">
            <dl className="flex flex-col gap-1.5 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-texto2">Estado</dt>
                <dd className="font-bold">{estado}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-texto2">Cambios pendientes</dt>
                <dd className="font-bold tabular">{sync.pendientes}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-texto2">Última sincronización</dt>
                <dd className="font-bold">{sync.ultimo ? haceCuanto(sync.ultimo) : '—'}</dd>
              </div>
            </dl>
            {sync.error && (
              <Aviso tono="gasto" className="mt-3">
                {sync.error}
              </Aviso>
            )}
            <Boton className="mt-3 w-full" onClick={() => void sincronizar()} disabled={sync.estado === 'sincronizando'}>
              Sincronizar ahora
            </Boton>
            <p className="mt-2 text-[12.5px] text-texto2">En el iPhone la app solo sincroniza mientras está abierta. Lo que cargues sin conexión se envía cuando vuelva internet.</p>
            {rechazados.length > 0 && (
              <Aviso tono="aviso" className="mt-3">
                <p className="font-bold">{rechazados.length} cambios rechazados por el servidor</p>
                <ul className="mt-1 list-disc pl-4 text-[12.5px]">
                  {rechazados.slice(-5).map((r, i) => (
                    <li key={i}>
                      {r.tabla}: {r.error}
                    </li>
                  ))}
                </ul>
              </Aviso>
            )}
          </Tarjeta>
        )}

        {supabase && <PanelNotificaciones />}

        <Tarjeta titulo="App">
          <p className="text-[14px]">
            <span className="text-texto2">Versión </span>
            <b>{__APP_VERSION__}</b>
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <Boton variante="secundario" onClick={() => void buscarActualizacion()}>
              Buscar actualización
            </Boton>
            {!supabase && (
              <Boton variante="peligro" onClick={() => setBorrarLocal(true)}>
                Borrar todos los datos de este dispositivo
              </Boton>
            )}
          </div>
        </Tarjeta>
      </div>
      <Confirmar
        abierta={salir}
        titulo="¿Cerrar sesión?"
        texto={sync.pendientes ? `Tenés ${sync.pendientes} cambios sin enviar: se van a perder. Conectate y sincronizá antes.` : 'Se borra la copia de este dispositivo; tus datos quedan guardados en la nube.'}
        si="Cerrar sesión"
        onSi={async () => {
          setSalir(false);
          await supabase!.auth.signOut();
          await vaciarBaseLocal();
          location.reload();
        }}
        onNo={() => setSalir(false)}
      />
      <Confirmar
        abierta={borrarLocal}
        titulo="¿Borrar todo?"
        texto="Se borran todos los datos de este dispositivo y no se pueden recuperar. Exportá un respaldo antes si lo necesitás."
        si="Sí, borrar todo"
        onSi={async () => {
          setBorrarLocal(false);
          await vaciarBaseLocal();
          location.reload();
        }}
        onNo={() => setBorrarLocal(false)}
      />
    </Pantalla>
  );
}
