-- Billeterita · migración inicial
-- Pegar completo en Supabase → SQL Editor → Run.
-- La base guarda solo datos crudos; todo lo calculado se hace en la app.

create type tipo_categoria as enum ('ingreso', 'gasto');
create type tipo_cuenta    as enum ('dia_a_dia', 'ahorro');
create type moneda         as enum ('ARS', 'USD');
create type frecuencia     as enum ('mensual', 'cada_2', 'cada_3', 'cada_6', 'anual', 'una_vez');

-- Columnas comunes: id (lo genera el cliente con crypto.randomUUID()), user_id, created_at, updated_at, deleted_at.

create table ajustes (
  id              uuid primary key,
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  mes_inicio      date not null check (extract(day from mes_inicio) = 1),
  meses_promedio  int  not null default 3 check (meses_promedio between 1 and 12),
  nombre          text,
  dolar_auto      boolean not null default true,
  tipo_dolar      text not null default 'bolsa',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  unique (user_id)
);

create table categorias (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  nombre      text not null check (length(trim(nombre)) > 0),
  tipo        tipo_categoria not null,
  orden       int not null default 0,
  archivada   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table cuentas (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  nombre         text not null check (length(trim(nombre)) > 0),
  tipo           tipo_cuenta not null,
  moneda         moneda not null default 'ARS',
  saldo_inicial  numeric(14,2) not null default 0,
  orden          int not null default 0,
  archivada      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);

create table tarjetas (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  nombre      text not null check (length(trim(nombre)) > 0),
  dia_cierre  int check (dia_cierre between 1 and 31),
  orden       int not null default 0,
  archivada   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table dolar_mensual (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  mes         date not null check (extract(day from mes) = 1),
  valor       numeric(12,2) not null check (valor > 0),
  fuente      text not null default 'manual' check (fuente in ('manual', 'auto')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
-- Único por (usuario, mes) entre los no borrados.
create unique index dolar_mensual_usuario_mes on dolar_mensual (user_id, mes) where deleted_at is null;

create table movimientos (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  fecha        date not null check (fecha >= '2000-01-01'),
  categoria_id uuid not null references categorias(id),
  cuenta_id    uuid not null references cuentas(id),
  monto        numeric(14,2) not null check (monto > 0),
  descripcion  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table compras_tarjeta (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  fecha        date not null check (fecha >= '2000-01-01'),
  tarjeta_id   uuid not null references tarjetas(id),
  categoria_id uuid not null references categorias(id),
  descripcion  text,
  moneda       moneda not null default 'ARS',
  monto_total  numeric(14,2) not null check (monto_total > 0),
  cuotas       int not null default 1 check (cuotas between 1 and 72),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table traslados (
  id               uuid primary key,
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  fecha            date not null check (fecha >= '2000-01-01'),
  desde_cuenta_id  uuid not null references cuentas(id),
  hacia_cuenta_id  uuid references cuentas(id),
  hacia_tarjeta_id uuid references tarjetas(id),
  sale             numeric(14,2) not null check (sale > 0),
  entra            numeric(14,2) check (entra > 0),
  descripcion      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  check ((hacia_cuenta_id is null) <> (hacia_tarjeta_id is null)),
  check (hacia_cuenta_id is distinct from desde_cuenta_id)
);

create table fijos (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  concepto     text not null,
  categoria_id uuid not null references categorias(id),
  moneda       moneda not null default 'ARS',
  monto        numeric(14,2) not null check (monto > 0),
  frecuencia   frecuencia not null default 'mensual',
  primer_mes   date check (primer_mes is null or extract(day from primer_mes) = 1),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table metas (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  nombre       text not null,
  cuenta_id    uuid references cuentas(id),   -- null = todos tus ahorros
  moneda       moneda not null default 'ARS',
  objetivo     numeric(14,2) not null check (objetivo > 0),
  fecha_limite date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

-- updated_at lo pone siempre el servidor (también al insertar): así la sincronización
-- ("traer filas con updated_at ≥ último visto") no depende del reloj de cada dispositivo.
create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['ajustes','categorias','cuentas','tarjetas','dolar_mensual',
                           'movimientos','compras_tarjeta','traslados','fijos','metas'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy dueno on %I for all to authenticated
                    using (user_id = (select auth.uid()))
                    with check (user_id = (select auth.uid()))', t);
    execute format('create trigger trg_updated_at before insert or update on %I
                    for each row execute function set_updated_at()', t);
    execute format('create index on %I (user_id, updated_at)', t);
  end loop;
end $$;

-- Índices para las claves foráneas.
create index on movimientos (categoria_id);
create index on movimientos (cuenta_id);
create index on compras_tarjeta (tarjeta_id);
create index on compras_tarjeta (categoria_id);
create index on traslados (desde_cuenta_id);
create index on traslados (hacia_cuenta_id);
create index on traslados (hacia_tarjeta_id);
create index on fijos (categoria_id);
create index on metas (cuenta_id);
