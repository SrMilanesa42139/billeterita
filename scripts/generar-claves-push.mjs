// Genera las claves VAPID (para firmar las notificaciones push) y un secreto para la tarea diaria.
// Uso: node scripts/generar-claves-push.mjs  → escribe .env.push.local (no se sube al repo).
// La clave PÚBLICA va en la app (VITE_VAPID_PUBLIC_KEY); la PRIVADA y el CRON_SECRET, solo en Supabase/GitHub.
import { createECDH, randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const ARCHIVO = '.env.push.local';
if (existsSync(ARCHIVO) && !process.argv.includes('--forzar')) {
  console.log(`${ARCHIVO} ya existe (usá --forzar para generar claves nuevas; las suscripciones actuales dejarían de funcionar).`);
  process.exit(0);
}
const b64url = (b) => Buffer.from(b).toString('base64url');
const ecdh = createECDH('prime256v1');
ecdh.generateKeys();
const publica = b64url(ecdh.getPublicKey());
const privada = b64url(ecdh.getPrivateKey());
const cron = b64url(randomBytes(32));

writeFileSync(
  ARCHIVO,
  [
    '# Claves de notificaciones push de Billeterita. NO subir al repo.',
    '# En la app (GitHub → Variables y .env.local):',
    `VITE_VAPID_PUBLIC_KEY=${publica}`,
    '# En Supabase → Edge Functions → Secrets:',
    `VAPID_PUBLIC_KEY=${publica}`,
    `VAPID_PRIVATE_KEY=${privada}`,
    'VAPID_SUBJECT=https://srmilanesa42139.github.io/billeterita/',
    `CRON_SECRET=${cron}`,
    '# En GitHub → Secrets (el mismo valor que en Supabase):',
    `# CRON_SECRET=${cron}`,
    '',
  ].join('\n'),
);
console.log(`Listo: ${ARCHIVO}`);
console.log(`Clave pública: ${publica}`);
