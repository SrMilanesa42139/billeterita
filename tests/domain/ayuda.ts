import type {
  Categoria, CompraTarjeta, Cuenta, Datos, Fijo, Meta, Movimiento, Moneda, Tarjeta, TipoCuenta, Traslado,
} from '../../src/domain/tipos';
import { datosVacios } from '../../src/domain/tipos';

/** Hoy fijo para que los tests sean reproducibles (sección 12). */
export const HOY = '2026-11-28';

let n = 0;
const id = (p: string) => `${p}-${++n}`;

/** Constructor chico de datos de prueba, con nombres legibles. */
export function armar() {
  const d: Datos = datosVacios();
  d.ajustes = { id: 'aj', mes_inicio: '2026-08-01', meses_promedio: 3 };
  const api = {
    datos: d,
    dolar(mes: string, valor: number) {
      d.dolar_mensual.push({ id: id('usd'), mes, valor });
      return api;
    },
    cat(nombre: string, tipo: 'ingreso' | 'gasto'): Categoria {
      const c: Categoria = { id: id('cat'), nombre, tipo, orden: d.categorias.length, archivada: false };
      d.categorias.push(c);
      return c;
    },
    cuenta(nombre: string, tipo: TipoCuenta, moneda: Moneda, saldo_inicial: number): Cuenta {
      const c: Cuenta = { id: id('cta'), nombre, tipo, moneda, saldo_inicial, orden: d.cuentas.length, archivada: false };
      d.cuentas.push(c);
      return c;
    },
    tarjeta(nombre: string, dia_cierre: number | null): Tarjeta {
      const t: Tarjeta = { id: id('tj'), nombre, dia_cierre, orden: d.tarjetas.length, archivada: false };
      d.tarjetas.push(t);
      return t;
    },
    mov(fecha: string, cat: Categoria, cuenta: Cuenta, monto: number): Movimiento {
      const m: Movimiento = { id: id('mov'), fecha, categoria_id: cat.id, cuenta_id: cuenta.id, monto };
      d.movimientos.push(m);
      return m;
    },
    compra(fecha: string, tarjeta: Tarjeta, cat: Categoria, monto_total: number, cuotas: number, moneda: Moneda = 'ARS', descripcion = ''): CompraTarjeta {
      const c: CompraTarjeta = { id: id('cmp'), fecha, tarjeta_id: tarjeta.id, categoria_id: cat.id, monto_total, cuotas, moneda, descripcion };
      d.compras_tarjeta.push(c);
      return c;
    },
    traslado(fecha: string, desde: Cuenta, hacia: Cuenta | Tarjeta, sale: number, entra: number | null = null): Traslado {
      const esCuenta = d.cuentas.some((c) => c.id === hacia.id);
      const t: Traslado = {
        id: id('tr'), fecha, desde_cuenta_id: desde.id,
        hacia_cuenta_id: esCuenta ? hacia.id : null, hacia_tarjeta_id: esCuenta ? null : hacia.id,
        sale, entra,
      };
      d.traslados.push(t);
      return t;
    },
    fijo(concepto: string, cat: Categoria, monto: number, frecuencia: Fijo['frecuencia'], primer_mes: string | null = null, moneda: Moneda = 'ARS'): Fijo {
      const f: Fijo = { id: id('fijo'), concepto, categoria_id: cat.id, monto, frecuencia, primer_mes, moneda };
      d.fijos.push(f);
      return f;
    },
    meta(nombre: string, cuenta: Cuenta | null, moneda: Moneda, objetivo: number, fecha_limite: string | null): Meta {
      const m: Meta = { id: id('meta'), nombre, cuenta_id: cuenta?.id ?? null, moneda, objetivo, fecha_limite };
      d.metas.push(m);
      return m;
    },
  };
  return api;
}

/** Dólar del ejemplo: ago 1.480 · sep 1.520 · oct 1.565 · nov 1.578. */
export function conDolarEjemplo(a: ReturnType<typeof armar>) {
  return a.dolar('2026-08-01', 1480).dolar('2026-09-01', 1520).dolar('2026-10-01', 1565).dolar('2026-11-01', 1578);
}
