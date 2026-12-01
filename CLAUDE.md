# Billeterita — notas para Claude Code

PWA de finanzas personales para un solo usuario (Argentina). Reemplaza la planilla «Control_Gastos_Personales.xlsx».
Fuentes de verdad: `Especificacion_App_Mis_Gastos.pdf` (datos y cálculos, manda en lógica) y `Maqueta_Mis_Gastos.pdf` (manda en lo visual). Si algo no coincide, avisar antes de decidir.

## Decisiones tomadas (no volver a preguntar)
- Nombre de la app: **Billeterita** (los PDF dicen «Mis Gastos»). Repo y ruta base: `/billeterita/` (`BASE` en `vite.config.ts`).
- PWA instalable (sin App Store) · datos sincronizados con Supabase · publicación en GitHub Pages (repo público) · un solo usuario con email y contraseña (sin magic links) · español de Argentina.
- Sin inflación, sin ajuste salarial, sin suba proyectada del dólar: la proyección es nominal.
- Dólar del mes: automático con dolarapi.com (`/v1/dolares/{tipo}`, por defecto `bolsa` = MEP) **y** editable a mano. Un valor cargado a mano no se pisa salvo «Actualizar ahora». Campo `fuente` ('manual' | 'auto') en `dolar_mensual`.
- Cuentas por defecto genéricas («Caja de ahorro Banco 1/2»); el usuario las renombra.
- **Cambios pedidos por el usuario respecto de la especificación:**
  - Descubierto por cuenta (`cuentas.limite_descubierto`): avisa sin bloquear; el saldo negativo resta del total.
  - Débito automático en tarjeta (`compras_tarjeta.debito_automatico`, `fin`): mismo monto todos los meses, sin fin.
  - R6 arrastra lo no pagado: `falta = saldo anterior (cuotas − pagos de meses previos desde mes_inicio) + cuotas del mes − pagado`. Antes cada mes se miraba solo.
  - «Cuota debitada»: atajo que crea un traslado «Pago de tarjeta» (resumen o cuota de una compra con `traslados.compra_id`), desde la cuenta fija `tarjetas.cuenta_debito_id`, siempre con confirmación.
  - Los débitos automáticos de tarjeta se pagan solo con el resumen (sin botón propio).
  - Débitos automáticos de cuenta (`debitos_cuenta`, `movimientos.debito_id`): no descuentan solos; «Debitado» crea el gasto. La proyección suma cuotas + débitos de cuenta como compromisos de cada mes.
  - Notificaciones push: `push_suscripciones`, `public/push-sw.js` (importScripts del SW), función `supabase/functions/avisos-debitos` (Deno, web-push) y workflow diario `avisos-debitos.yml`. Claves en `.env.push.local` (nunca al repo).
- Cambios con columnas nuevas: primero correr la migración en Supabase, después publicar.

## Arquitectura
- `src/domain/` — motor de cálculo **puro** (sin React ni red). Recibe los datos crudos y `hoy` como parámetro; nunca lee el reloj. Reglas R1–R13 de la especificación: `dolar.ts` (R1), `movimientos.ts` (R2), `tarjetas.ts` (R3, R6), `traslados.ts` (R4), `saldos.ts` (R5), `resumen.ts` (R7, R8), `fijos.ts` (R9), `proyeccion.ts` (R10), `metas.ts` (R11), `validaciones.ts` (R12), `dinero.ts` (R13 + formato es-AR). `calcularTodo(datos, hoy)` en `index.ts`.
- `src/data/` — `db.ts` (Dexie: copia local + `outbox`), `sync.ts` (push upsert / pull por `updated_at`, gana la última escritura), `acciones.ts` (escrituras: Dexie + outbox; borrado lógico con `deleted_at`), `supabase.ts` (null ⇒ «modo local»), `dolarApi.ts`, `planilla.ts` (Excel → Datos; también lo usa Node), `respaldo.ts` (Excel/JSON), `iniciales.ts`, `demo.ts`.
- `src/ui/` — pantallas (`pantallas/`), formularios de carga (`formularios/`), `componentes.tsx` (sistema visual), `estado.tsx` (contexto, live query, avisos con «Deshacer»).
- La base guarda solo datos crudos. Todo lo calculado se calcula en el cliente.
- `updated_at` lo pone un trigger del servidor en insert y update (la sync no depende del reloj del dispositivo).
- IDs generados en el cliente (`crypto.randomUUID()`), para crear sin conexión.
- Categorías, cuentas y tarjetas con registros no se borran: se **archivan**.
- HashRouter (GitHub Pages no tiene fallback de SPA).

## Sistema visual (maqueta pág. 2–3)
Tokens en `src/index.css` (`@theme`): primario #1D4ED8, fondo #F3F5FA, ingreso #0F6B3C, gasto #A3261F, aviso #8A4B00, info #1E3A8A, traslado #5B3FB8… Modo oscuro por `prefers-color-scheme`. Fuente Inter con números tabulares. Tarjetas radio 20 / padding 18; inputs ≥ 16 px (evita zoom en iOS); toques ≥ 44 px; botón principal alto 54. Colores de gráficos validados para daltonismo (`--color-graf-*`).

## Tests
- `npm test`. Los tests de `tests/domain/seccion12.test.ts` reproducen los valores de la sección 12 con hoy = 28/11/2026 y necesitan `tests/fixtures/demo.json`, que se genera desde «Control_Gastos_Personales_EJEMPLO.xlsx» con `npm run excel-a-json -- Control_Gastos_Personales_EJEMPLO.xlsx`. Si falta, se saltean. **Si un número no coincide, revisar la regla antes de tocar el test.**
- `tests/respaldo.test.ts`: exportar Excel/JSON e importar deja los mismos saldos.

## Pendiente / a verificar
- Correr los tests de la sección 12 cuando esté el Excel de ejemplo (el archivo `Control_Gastos_Personales.xlsx` de la carpeta es la planilla real del usuario, no el ejemplo; no subirla al repo: `*.xlsx` está en `.gitignore`).
- Ya probado: instalación y login en iPhone, y sincronización con Supabase real (30/11/2026).
- No poner nombres ni datos personales en el repo: es público.
