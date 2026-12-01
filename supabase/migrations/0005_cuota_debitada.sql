-- Billeterita · «Cuota debitada»
-- tarjetas.cuenta_debito_id: cuenta fija de la que se debita el resumen (opcional).
-- traslados.compra_id: si el pago es de la cuota de una compra puntual (opcional).
-- Correr en Supabase → SQL Editor ANTES de publicar la versión que lo usa.

alter table tarjetas
  add column if not exists cuenta_debito_id uuid references cuentas(id);

alter table traslados
  add column if not exists compra_id uuid references compras_tarjeta(id);

create index if not exists tarjetas_cuenta_debito_id_idx on tarjetas (cuenta_debito_id);
create index if not exists traslados_compra_id_idx on traslados (compra_id);
