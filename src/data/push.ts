// Notificaciones push (avisos de débitos el día anterior y el día del débito).
// La app guarda la suscripción de este dispositivo en Supabase; la función «avisos-debitos»
// las manda cada mañana. En el iPhone solo funciona con la app instalada (iOS 16.4 o más).

import { supabase } from './supabase';

const CLAVE_PUBLICA = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export type EstadoPush = 'no_soportado' | 'sin_configurar' | 'instalar' | 'bloqueado' | 'activo' | 'inactivo';

const esIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function base64UrlABytes(b64: string): Uint8Array<ArrayBuffer> {
  const relleno = '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + relleno).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function registro(): Promise<ServiceWorkerRegistration | undefined> {
  if (!('serviceWorker' in navigator)) return undefined;
  return (await navigator.serviceWorker.getRegistration()) ?? undefined;
}

export async function estadoPush(): Promise<EstadoPush> {
  if (!supabase || !CLAVE_PUBLICA) return 'sin_configurar';
  if (esIOS() && !instalada()) return 'instalar';
  if (!('PushManager' in window) || !('Notification' in window) || !('serviceWorker' in navigator)) return 'no_soportado';
  if (Notification.permission === 'denied') return 'bloqueado';
  const reg = await registro();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'activo' : 'inactivo';
}

/** Pide permiso (tiene que llamarse desde un toque del usuario), se suscribe y guarda la suscripción. */
export async function activarPush(): Promise<void> {
  if (!supabase || !CLAVE_PUBLICA) throw new Error('Las notificaciones no están configuradas.');
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No diste permiso para las notificaciones.');
  const reg = (await registro()) ?? (await navigator.serviceWorker.ready);
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlABytes(CLAVE_PUBLICA) }));
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error } = await supabase
    .from('push_suscripciones')
    .upsert({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, dispositivo: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' });
  if (error) throw new Error(error.message);
}

export async function desactivarPush(): Promise<void> {
  const reg = await registro();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase?.from('push_suscripciones').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

/** Pide a la función que mande ya una notificación de prueba a este usuario. */
export async function probarPush(): Promise<void> {
  if (!supabase) throw new Error('Sin Supabase.');
  const { error } = await supabase.functions.invoke('avisos-debitos', { body: { prueba: true } });
  if (error) throw new Error(error.message);
}
