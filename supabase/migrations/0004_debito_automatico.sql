-- Billeterita · débito automático en tarjeta
-- Una "compra" con debito_automatico = true se cobra todos los meses, sin fin:
-- monto_total es el monto POR MES y cuotas queda en 1.
-- fin = último mes que se cobra (día 1); null = sigue todos los meses.
-- Correr en Supabase → SQL Editor ANTES de publicar la versión que lo usa.

alter table compras_tarjeta
  add column if not exists debito_automatico boolean not null default false,
  add column if not exists fin date check (fin is null or extract(day from fin) = 1);
