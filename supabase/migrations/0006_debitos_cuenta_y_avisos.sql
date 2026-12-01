-- Billeterita · débitos automáticos de cuenta + notificaciones
-- Correr en Supabase → SQL Editor ANTES de publicar la versión que lo usa.

-- 1) Débitos automáticos de una cuenta (luz, gas, seguro…).
--    No descuentan nada solos: el usuario confirma con «Debitado» y eso crea un movimiento con debito_id.
create table if not exists debitos_cuenta (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  descripcion  text not null check (length(trim(descripcion)) > 0),
  categoria_id uuid not null references categorias(id),
  cuenta_id    uuid not null references cuentas(id),
  monto        numeric(14,2) not null check (monto > 0),
  dia          int check (dia between 1 and 31),          -- null = sin fecha (no avisa)
  desde        date not null check (extract(day from desde) = 1),
  fin          date check (fin is null or extract(day from fin) = 1),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

alter table debitos_cuenta enable row level security;
create policy dueno on debitos_cuenta for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create trigger trg_updated_at before insert or update on debitos_cuenta
  for each row execute function set_updated_at();
create index if not exists debitos_cuenta_user_updated_idx on debitos_cuenta (user_id, updated_at);
create index if not exists debitos_cuenta_categoria_idx on debitos_cuenta (categoria_id);
create index if not exists debitos_cuenta_cuenta_idx on debitos_cuenta (cuenta_id);

alter table movimientos
  add column if not exists debito_id uuid references debitos_cuenta(id);
create index if not exists movimientos_debito_id_idx on movimientos (debito_id);

-- 2) Suscripciones a notificaciones push (una por dispositivo/navegador).
create table if not exists push_suscripciones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  dispositivo text,
  created_at  timestamptz not null default now()
);
alter table push_suscripciones enable row level security;
create policy dueno on push_suscripciones for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index if not exists push_suscripciones_user_idx on push_suscripciones (user_id);

-- 3) Permisos de la Data API.
grant select, insert, update, delete on debitos_cuenta, push_suscripciones to authenticated;
revoke all on debitos_cuenta, push_suscripciones from anon;

-- La función «avisos-debitos» usa la clave secreta (rol service_role): solo necesita leer y
-- borrar suscripciones vencidas.
grant usage on schema public to service_role;
grant select on debitos_cuenta, movimientos, cuentas to service_role;
grant select, delete on push_suscripciones to service_role;
