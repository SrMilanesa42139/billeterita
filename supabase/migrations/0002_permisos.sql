-- Billeterita · permisos de la Data API
-- Los proyectos nuevos de Supabase no dan permisos automáticos sobre las tablas de "public".
-- Solo el usuario con sesión iniciada (authenticated) puede usarlas; RLS limita cada fila a su dueño.
-- El rol anónimo (anon) NO recibe permisos: sin login no se ve nada.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  ajustes, categorias, cuentas, tarjetas, dolar_mensual,
  movimientos, compras_tarjeta, traslados, fijos, metas
to authenticated;

revoke all on
  ajustes, categorias, cuentas, tarjetas, dolar_mensual,
  movimientos, compras_tarjeta, traslados, fijos, metas
from anon;
