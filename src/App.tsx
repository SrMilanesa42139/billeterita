import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './data/supabase';
import { iniciarSyncAutomatica } from './data/sync';
import { leerMeta, guardarMeta, vaciarBaseLocal } from './data/db';
import { ProveedorAvisos, ProveedorDatos, useDatosLocales, useSync } from './ui/estado';
import { Login, NuevaContrasena } from './ui/pantallas/Login';
import { Asistente } from './ui/pantallas/Asistente';
import { Shell } from './ui/Shell';
import { Inicio } from './ui/pantallas/Inicio';
import { Movimientos } from './ui/pantallas/Movimientos';
import { Mas } from './ui/pantallas/Mas';
import { SaldosPantalla } from './ui/pantallas/Saldos';
import { MetasPantalla } from './ui/pantallas/Metas';
import { FijosPantalla } from './ui/pantallas/Fijos';
import { TarjetasPantalla } from './ui/pantallas/Tarjetas';
import { DebitosPantalla } from './ui/pantallas/Debitos';
import { CuentaPantalla } from './ui/pantallas/Cuenta';
import { FormMovimiento } from './ui/formularios/FormMovimiento';
import { FormCompra } from './ui/formularios/FormCompra';
import { FormTraslado } from './ui/formularios/FormTraslado';
import { FormFijo } from './ui/formularios/FormFijo';
import { FormMeta } from './ui/formularios/FormMeta';
import { FormDebito } from './ui/formularios/FormDebito';
import { Cargando } from './ui/pantallas/Cargando';
const Configuracion = lazy(() => import('./ui/pantallas/Configuracion').then((m) => ({ default: m.Configuracion })));
const Respaldo = lazy(() => import('./ui/pantallas/Respaldo').then((m) => ({ default: m.Respaldo })));
const ResumenPantalla = lazy(() => import('./ui/pantallas/Resumen').then((m) => ({ default: m.ResumenPantalla })));
const ProyeccionPantalla = lazy(() => import('./ui/pantallas/Proyeccion').then((m) => ({ default: m.ProyeccionPantalla })));

export function App() {
  return (
    <ProveedorAvisos>
      <HashRouter>{supabase ? <ConLogin /> : <ConDatos />}</HashRouter>
    </ProveedorAvisos>
  );
}

/** Con Supabase configurado: pide iniciar sesión (email y contraseña). */
function ConLogin() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  const [recuperar, setRecuperar] = useState(() => sessionStorage.getItem('billeterita-recuperar') === '1');

  useEffect(() => {
    const sb = supabase!;
    void sb.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = sb.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') setRecuperar(true);
      setSesion(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Si entra otro usuario en este dispositivo, se borra la copia local del anterior.
  const [listo, setListo] = useState(false);
  useEffect(() => {
    if (!sesion) {
      setListo(false);
      return;
    }
    let vivo = true;
    void (async () => {
      const anterior = await leerMeta<string>('usuario');
      // También borra lo que haya quedado del «modo local» (sin usuario).
      if (anterior !== sesion.user.id) await vaciarBaseLocal();
      await guardarMeta('usuario', sesion.user.id);
      if (vivo) setListo(true);
    })();
    return () => {
      vivo = false;
    };
  }, [sesion?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => (listo ? iniciarSyncAutomatica() : undefined), [listo]);

  if (sesion === undefined) return <Cargando />;
  if (!sesion) return <Login />;
  if (recuperar)
    return (
      <NuevaContrasena
        alTerminar={() => {
          sessionStorage.removeItem('billeterita-recuperar');
          setRecuperar(false);
        }}
      />
    );
  if (!listo) return <Cargando />;
  return <ConDatos />;
}

function ConDatos() {
  const datos = useDatosLocales();
  const sync = useSync();
  if (!datos) return <Cargando />;
  if (!datos.ajustes) {
    // En un dispositivo nuevo, esperar la primera descarga antes de ofrecer el asistente.
    if (supabase && !sync.descargado && sync.estado !== 'sin_conexion' && sync.estado !== 'error') return <Cargando texto="Descargando tus datos…" />;
    return <Asistente />;
  }
  return (
    <ProveedorDatos datos={datos}>
      <ArribaAlNavegar />
      <Suspense fallback={<Cargando />}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Inicio />} />
          <Route path="movimientos" element={<Movimientos />} />
          <Route path="proyeccion" element={<ProyeccionPantalla />} />
          <Route path="mas" element={<Mas />} />
          <Route path="saldos" element={<SaldosPantalla />} />
          <Route path="resumen" element={<ResumenPantalla />} />
          <Route path="metas" element={<MetasPantalla />} />
          <Route path="fijos" element={<FijosPantalla />} />
          <Route path="tarjetas" element={<TarjetasPantalla />} />
          <Route path="debitos" element={<DebitosPantalla />} />
          <Route path="configuracion" element={<Configuracion />} />
          <Route path="respaldo" element={<Respaldo />} />
          <Route path="cuenta" element={<CuentaPantalla />} />
        </Route>
        <Route path="cargar/movimiento" element={<FormMovimiento />} />
        <Route path="cargar/compra" element={<FormCompra />} />
        <Route path="cargar/traslado" element={<FormTraslado />} />
        <Route path="cargar/fijo" element={<FormFijo />} />
        <Route path="cargar/meta" element={<FormMeta />} />
        <Route path="cargar/debito" element={<FormDebito />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </ProveedorDatos>
  );
}

/** Cada pantalla nueva empieza arriba de todo. */
function ArribaAlNavegar() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
