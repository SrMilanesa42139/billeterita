import type { Datos, Fecha } from './tipos';
import { crearContexto, type Contexto } from './contexto';
import { calcularSaldos, type Saldos } from './saldos';
import { resumenMensual, type MesResumen } from './resumen';
import { calcularProyeccion, type Proyeccion } from './proyeccion';
import { comprasConInfo, tarjetasDelMes, type TarjetaDelMes } from './tarjetas';
import { infoMeta, teAlcanza, type InfoMeta, type TeAlcanza } from './metas';

export * from './tipos';
export * from './fechas';
export * from './dinero';
export * from './dolar';
export * from './contexto';
export * from './movimientos';
export * from './tarjetas';
export * from './traslados';
export * from './saldos';
export * from './descubierto';
export * from './resumen';
export * from './fijos';
export * from './debitos';
export * from './proyeccion';
export * from './metas';
export * from './validaciones';

export interface Calculo {
  ctx: Contexto;
  saldos: Saldos;
  resumen: MesResumen[];
  proyeccion: Proyeccion;
  tarjetasMes: TarjetaDelMes[];
  compras: ReturnType<typeof comprasConInfo>;
  metas: InfoMeta[];
  teAlcanza: TeAlcanza;
}

/** Calcula todo a partir de los datos crudos y la fecha de hoy (función pura). */
export function calcularTodo(datos: Datos, hoy: Fecha): Calculo {
  const ctx = crearContexto(datos, hoy);
  const saldos = calcularSaldos(ctx);
  const resumen = resumenMensual(ctx);
  const proyeccion = calcularProyeccion(ctx, resumen, saldos.total.pesos);
  const metas = ctx.metas.map((m) => infoMeta(m, ctx, saldos));
  return {
    ctx,
    saldos,
    resumen,
    proyeccion,
    tarjetasMes: tarjetasDelMes(ctx),
    compras: comprasConInfo(ctx),
    metas,
    teAlcanza: teAlcanza(metas, proyeccion.promedioTeSobraria),
  };
}
