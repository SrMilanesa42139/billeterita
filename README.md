# Billeterita

App web instalable (PWA) para llevar tus finanzas personales desde el iPhone y la compu, con los mismos datos en los dos lugares. Reemplaza la planilla «Control_Gastos_Personales.xlsx»: cuentas en pesos y dólares, cuotas de tarjeta, traslados, fijos, saldos, resumen mensual, proyección a 12 meses y metas de ahorro.

- **Especificación:** `Especificacion_App_Mis_Gastos.pdf` (datos y cálculos) · **Maqueta:** `Maqueta_Mis_Gastos.pdf` (visual).
- **Stack:** Vite + React + TypeScript · Tailwind · Dexie (copia local) · Supabase (nube) · GitHub Pages.

## Probarla en tu compu

```powershell
npm install
npm run dev
```

Abrí <http://localhost:5173/billeterita/>. Sin Supabase configurado funciona en **modo local** (los datos quedan solo en ese navegador) y podés tocar «Probar con datos de ejemplo».

Otros comandos:

| Comando | Qué hace |
|---|---|
| `npm test` | Tests del motor de cálculo (Vitest) |
| `npm run build` | Revisa tipos y compila a `dist/` |
| `npm run excel-a-json -- planilla.xlsx salida.json` | Convierte una planilla en JSON (por defecto, el Excel de ejemplo → `tests/fixtures/demo.json`) |
| `npm run iconos` | Regenera los íconos de `public/` |

## Ponerla en internet (una sola vez, ~20 minutos)

### 1. Supabase (la nube donde viven tus datos)

1. Creá una cuenta en [supabase.com](https://supabase.com) y un proyecto (región **São Paulo**). Guardá la contraseña de la base.
2. **SQL Editor** → pegá todo `supabase/migrations/0001_init.sql` → **Run** (si avisa de RLS, elegí «Run and enable RLS»). Después, en otra query, pegá `supabase/migrations/0002_permisos.sql` → **Run**.
3. **Authentication → Users → Add user**: tu email y contraseña, marcando *Auto confirm user*.
4. **Authentication → Sign In / Providers**: desactivá **Allow new users to sign up** (nadie más puede registrarse).
5. **Settings → API Keys**: copiá la **Project URL** y la **Publishable key** (`sb_publishable_…`). **No** uses ni compartas la *secret key*.

### 2. GitHub Pages

1. Creá un repositorio **público** llamado `billeterita` (GitHub Pages gratis solo publica repos públicos; no hay datos ni secretos en el código).
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → pestaña Variables** → agregá `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (son públicas por diseño: van como *variables*, no como secretos).
4. Subí el código a la rama `main`. Cada push corre los tests, compila y publica en `https://<tu-usuario>.github.io/billeterita/`.
5. En Supabase: **Authentication → URL Configuration → Site URL** = esa misma dirección (sirve para «Olvidé mi contraseña»).

> Si el repositorio se llama distinto, cambiá `BASE` en `vite.config.ts`.

### 3. En el iPhone

1. Abrí la dirección en **Safari** → **Compartir** → **Agregar a pantalla de inicio**.
2. Abrí la app **desde el ícono** e iniciá sesión ahí (la app instalada tiene su propio almacenamiento, separado de Safari).

## Cómo se usa

- **(+)** abajo al centro: Gasto, Ingreso, Compra con tarjeta o Traslado. La fecha de hoy ya viene puesta.
- **Traslado** = plata que cambia de lugar (sacar efectivo, comprar dólares, pasar a un plazo fijo, **pagar la tarjeta**). No es gasto ni ingreso.
- **Compra con tarjeta** se carga una sola vez; las cuotas caen solas en cada mes según el día de cierre.
- **Fijos** (Más → Fijos): sueldo, aguinaldo, alquiler… Se usan para la proyección.
- **Dólar:** se actualiza solo con el dólar MEP (dolarapi.com) al abrir la app. Podés elegir otro tipo o cargarlo a mano en Más → Configuración.
- **Sin conexión:** podés cargar igual; se sincroniza cuando vuelve internet (en el iPhone, mientras la app está abierta). Arriba en Inicio ves «Al día», «n cambios pendientes» o «Sin conexión».
- **Tirar hacia abajo** en Inicio sincroniza y actualiza el dólar.

## Notificaciones de débitos (opcional)

Los **débitos automáticos de cuenta** con día cargado avisan el día anterior y el día del débito, aunque la app esté cerrada. Para activarlo, una sola vez:

1. `node scripts/generar-claves-push.mjs` → crea `.env.push.local` (no se sube al repo) con las claves.
2. Supabase → **SQL Editor**: correr `supabase/migrations/0006_debitos_cuenta_y_avisos.sql`.
3. Supabase → **Edge Functions → Deploy a new function → Via editor**: nombre `avisos-debitos`, pegar `supabase/functions/avisos-debitos/index.ts` → **Deploy**. En los detalles de la función, **desactivar «Verify JWT»** (la función valida sola).
4. Supabase → **Edge Functions → Secrets**: cargar `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` y `CRON_SECRET` (los valores están en `.env.push.local`).
5. GitHub → **Settings → Secrets and variables → Actions**: variable `VITE_VAPID_PUBLIC_KEY` y secreto `CRON_SECRET` (mismo valor que en Supabase).
6. En el iPhone (app instalada, iOS 16.4 o más): **Más → Débitos automáticos → Activar avisos** → **Probar**.

El workflow `avisos-debitos.yml` llama a la función todos los días a las 8:00 (hora de Argentina).

## Respaldo

**Más → Respaldo → Exportar a Excel** cada tanto. El Excel tiene las mismas hojas que la planilla original y se puede volver a importar. También podés exportar/importar JSON, o **importar tu planilla** «Control_Gastos_Personales.xlsx» actual.

## Derechos de autor

© 2026 [SrMilanesa42139](https://github.com/SrMilanesa42139). Todos los derechos reservados: el código se puede ver, pero no copiar, modificar ni usar sin permiso. Ver [LICENSE](LICENSE).

## Notas

- Supabase gratis pausa un proyecto tras ~1 semana sin actividad (los datos no se pierden; se reactiva desde el panel). Usándola a diario no pasa; además el workflow `mantener-supabase.yml` hace una consulta cada 3 días.
- La proyección es nominal: sin inflación ni suba del dólar (usa el último dólar cargado).
