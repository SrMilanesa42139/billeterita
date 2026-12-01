-- Billeterita · descubierto en cuenta
-- null = la cuenta no tiene descubierto; > 0 = límite acordado con el banco (en la moneda de la cuenta).
-- Correr en Supabase → SQL Editor ANTES de publicar la versión que lo usa.

alter table cuentas
  add column if not exists limite_descubierto numeric(14,2)
  check (limite_descubierto is null or limite_descubierto > 0);
