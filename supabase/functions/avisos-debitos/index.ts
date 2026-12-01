// Supabase Edge Function «avisos-debitos»
// Manda notificaciones push de los débitos automáticos de cuenta: el día anterior y el día del débito.
//
// - Todos los días (la llama .github/workflows/avisos-debitos.yml con el header x-cron-secret).
// - Prueba: la app la llama con la sesión del usuario y body { "prueba": true }.
//
// Secretos (Supabase → Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET.
// SUPABASE_URL y la clave secreta las pone Supabase solo. Desactivar «Verify JWT» (la función valida por su cuenta).

import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const ZONA = 'America/Argentina/Buenos_Aires';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function claveSecreta(): string {
  try {
    const j = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    const k = j.default ?? Object.values(j)[0];
    if (k) return k;
  } catch {
    // sigue con la clave vieja
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, claveSecreta(), { auth: { persistSession: false } });
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// ---------- Fechas (AAAA-MM-DD, en hora de Argentina) ----------
const hoyAR = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function sumarDias(f: string, n: number): string {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const mesDe = (f: string) => `${f.slice(0, 7)}-01`;
const diasDelMes = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();

interface Debito {
  id: string;
  user_id: string;
  descripcion: string;
  cuenta_id: string;
  monto: number;
  dia: number | null;
  desde: string;
  fin: string | null;
}

function fechaDebito(d: Debito, m: string): string | null {
  if (!d.dia) return null;
  return `${m.slice(0, 8)}${String(Math.min(d.dia, diasDelMes(m))).padStart(2, '0')}`;
}
const activoEn = (d: Debito, m: string) => m >= mesDe(d.desde) && (!d.fin || m <= mesDe(d.fin));

function fmtMonto(n: number, moneda: string) {
  const v = new Intl.NumberFormat('es-AR', { minimumFractionDigits: moneda === 'USD' ? 2 : 0, maximumFractionDigits: moneda === 'USD' ? 2 : 0 }).format(n);
  return `${moneda === 'USD' ? 'US$' : '$'} ${v}`;
}

// ---------- Envío ----------
interface Sub {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

async function enviar(subs: Sub[], mensaje: { titulo: string; texto: string; tag?: string }) {
  let ok = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...mensaje, url: './#/debitos' }), { TTL: 60 * 60 * 12 });
      ok++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // La suscripción ya no existe (se desinstaló la app o se quitó el permiso): se borra.
      if (status === 404 || status === 410) await admin.from('push_suscripciones').delete().eq('id', s.id);
      else console.error('Error enviando a', s.endpoint.slice(0, 40), status, e);
    }
  }
  return ok;
}

async function avisosDelDia() {
  const hoy = hoyAR();
  const manana = sumarDias(hoy, 1);
  const meses = [...new Set([mesDe(hoy), mesDe(manana)])];

  const { data: debitos, error } = await admin
    .from('debitos_cuenta')
    .select('id, user_id, descripcion, cuenta_id, monto, dia, desde, fin')
    .is('deleted_at', null)
    .not('dia', 'is', null);
  if (error) throw error;
  if (!debitos?.length) return { hoy, enviados: 0 };

  const { data: pagos, error: e2 } = await admin
    .from('movimientos')
    .select('debito_id, fecha')
    .in('debito_id', debitos.map((d) => d.id))
    .is('deleted_at', null)
    .gte('fecha', meses[0]);
  if (e2) throw e2;
  const pagado = new Set((pagos ?? []).map((p) => `${p.debito_id}|${mesDe(p.fecha)}`));

  const { data: cuentas } = await admin.from('cuentas').select('id, nombre, moneda').in('id', [...new Set(debitos.map((d) => d.cuenta_id))]);
  const cuenta = new Map((cuentas ?? []).map((c) => [c.id, c]));

  // user_id → lista de avisos
  const porUsuario = new Map<string, { cuando: 'hoy' | 'mañana'; texto: string }[]>();
  for (const d of debitos as Debito[]) {
    for (const [dia, cuando] of [[hoy, 'hoy'], [manana, 'mañana']] as const) {
      const m = mesDe(dia);
      if (!activoEn(d, m) || fechaDebito(d, m) !== dia || pagado.has(`${d.id}|${m}`)) continue;
      const c = cuenta.get(d.cuenta_id);
      const texto = `${d.descripcion}: ${fmtMonto(Number(d.monto), c?.moneda ?? 'ARS')}${c ? ` de ${c.nombre}` : ''}`;
      porUsuario.set(d.user_id, [...(porUsuario.get(d.user_id) ?? []), { cuando, texto }]);
    }
  }
  if (!porUsuario.size) return { hoy, enviados: 0 };

  const { data: subs } = await admin.from('push_suscripciones').select('id, user_id, endpoint, p256dh, auth').in('user_id', [...porUsuario.keys()]);
  let enviados = 0;
  for (const [usuario, avisos] of porUsuario) {
    const deHoy = avisos.filter((a) => a.cuando === 'hoy');
    const deManana = avisos.filter((a) => a.cuando === 'mañana');
    const titulo =
      avisos.length === 1
        ? `${deHoy.length ? 'Hoy' : 'Mañana'} se debita ${avisos[0].texto.split(':')[0]}`
        : [deHoy.length ? `${deHoy.length} hoy` : '', deManana.length ? `${deManana.length} mañana` : ''].filter(Boolean).join(' y ').replace(/^/, 'Débitos: ');
    const texto = avisos.length === 1 ? avisos[0].texto.split(': ').slice(1).join(': ') : avisos.map((a) => `${a.cuando === 'hoy' ? 'Hoy' : 'Mañana'} · ${a.texto}`).join('\n');
    enviados += await enviar((subs ?? []).filter((s) => s.user_id === usuario) as Sub[], { titulo, texto, tag: `debitos-${hoy}` });
  }
  return { hoy, enviados };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const cuerpo = (await req.json().catch(() => ({}))) as { prueba?: boolean };

    // Notificación de prueba para el usuario que la pide desde la app.
    if (cuerpo.prueba) {
      const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return json({ error: 'Sin sesión' }, 401);
      const { data: subs } = await admin.from('push_suscripciones').select('id, user_id, endpoint, p256dh, auth').eq('user_id', data.user.id);
      if (!subs?.length) return json({ error: 'Este usuario no tiene notificaciones activadas' }, 404);
      const enviados = await enviar(subs as Sub[], { titulo: 'Billeterita', texto: '¡Listo! Así te van a llegar los avisos de tus débitos.', tag: 'prueba' });
      return json({ enviados });
    }

    // Aviso diario (tarea programada).
    if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return json({ error: 'No autorizado' }, 401);
    return json(await avisosDelDia());
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
