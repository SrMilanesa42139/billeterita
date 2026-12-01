// Datos inventados para probar la app en «modo local» (sin cuenta de Supabase).
// Se generan relativos a hoy: 3 meses terminados + el mes en curso.

import type { Categoria, CompraTarjeta, Cuenta, Datos, DebitoCuenta, Fijo, Meta, Movimiento, Tarjeta, Traslado, DolarMensual } from '../domain/tipos';
import { sumarMeses, mes as mesDe } from '../domain/fechas';
import { categoriasIniciales, cuentasIniciales, tarjetasIniciales } from './iniciales';
import { nuevoId } from './acciones';
import { crearContexto } from '../domain/contexto';
import { cuotasPorTarjeta } from '../domain/tarjetas';

export function datosDemo(hoy: string): Datos {
  const actual = mesDe(hoy);
  const inicio = sumarMeses(actual, -3);
  const categorias: Categoria[] = categoriasIniciales();
  const cuentas: Cuenta[] = cuentasIniciales();
  const tarjetas: Tarjeta[] = tarjetasIniciales();
  const saldos = [250000, 120000, 40000, 30000, 1500, 800, 1000000, 600000];
  cuentas.forEach((c, i) => (c.saldo_inicial = saldos[i]));
  cuentas[0].limite_descubierto = 300000;
  const cat = (n: string) => categorias.find((c) => c.nombre === n)!;
  const cta = (n: string) => cuentas.find((c) => c.nombre === n)!;
  const [visa, master] = tarjetas;
  const [b1, b2, efectivo, mp, usdEf, cajaUsd, pf] = cuentas;
  visa.cuenta_debito_id = b1.id;

  const dolar_mensual: DolarMensual[] = [1480, 1520, 1565, 1578].map((valor, i) => ({
    id: nuevoId(), mes: sumarMeses(inicio, i), valor, fuente: 'manual',
  }));

  const dia = (m: string, d: number) => {
    const f = `${m.slice(0, 8)}${String(d).padStart(2, '0')}`;
    return f > hoy && m === actual ? hoy : f;
  };
  const movimientos: Movimiento[] = [];
  const mov = (fecha: string, c: string, cuenta: Cuenta, monto: number, descripcion: string | null = null) =>
    movimientos.push({ id: nuevoId(), fecha, categoria_id: cat(c).id, cuenta_id: cuenta.id, monto, descripcion });
  const traslados: Traslado[] = [];
  const tr = (fecha: string, desde: Cuenta, hacia: Cuenta | null, haciaTj: Tarjeta | null, sale: number, entra: number | null, descripcion: string | null) =>
    traslados.push({ id: nuevoId(), fecha, desde_cuenta_id: desde.id, hacia_cuenta_id: hacia?.id ?? null, hacia_tarjeta_id: haciaTj?.id ?? null, sale, entra, descripcion });

  for (let i = 0; i < 4; i++) {
    const m = sumarMeses(inicio, i);
    mov(dia(m, 1), 'Sueldo', b1, 1200000 + i * 25000, 'Sueldo');
    mov(dia(m, 1), 'Sueldo', b2, 650000, 'Sueldo');
    if (i % 2) mov(dia(m, 12), 'Trabajos extra', b2, 180000, 'Diseño web');
    mov(dia(m, 3), 'Vivienda', b1, 380000, 'Alquiler');
    mov(dia(m, 5), 'Supermercado', b1, 85000, 'Compra semanal');
    mov(dia(m, 12), 'Supermercado', mp, 92000 + i * 3000, 'Súper');
    mov(dia(m, 19), 'Supermercado', efectivo, 76000, null);
    mov(dia(m, 8), 'Transporte', mp, 70000, 'Nafta');
    mov(dia(m, 10), 'Servicios', b1, 64000 + i * 2000, 'Luz y gas');
    mov(dia(m, 10), 'Internet y celular', b1, 38000, null);
    mov(dia(m, 15), 'Salud / Prepaga', b2, 145000, 'Prepaga');
    mov(dia(m, 20), 'Comida afuera', efectivo, 45000 + i * 5000, null);
    mov(dia(m, 22), 'Ocio y salidas', mp, 30000, 'Cine');
    if (i > 0) mov(dia(m, 7), 'Suscripciones', b1, 14000, 'Streaming');
    mov(dia(m, 25), 'Intereses y rendimientos', cta('FCI / Money market'), 18000, null);
    tr(dia(m, 6), b1, efectivo, null, 130000, null, 'Extracción');
    tr(dia(m, 2), b1, mp, null, 200000, null, 'Carga Mercado Pago');
    tr(dia(m, 20), b2, usdEf, null, Math.round(200 * dolar_mensual[i].valor), 200, 'Compra de dólares');
  }
  tr(dia(sumarMeses(inicio, 1), 21), b1, cajaUsd, null, 380000, 250, 'Dólares a la caja');
  tr(dia(sumarMeses(inicio, 2), 2), b1, pf, null, 300000, null, 'Plazo fijo');

  const compras_tarjeta: CompraTarjeta[] = [
    { id: nuevoId(), fecha: dia(inicio, 14), tarjeta_id: visa.id, categoria_id: cat('Hogar').id, descripcion: 'Heladera', moneda: 'ARS', monto_total: 1140000, cuotas: 12 },
    { id: nuevoId(), fecha: dia(sumarMeses(inicio, 1), 28), tarjeta_id: master.id, categoria_id: cat('Ropa').id, descripcion: 'Zapatillas', moneda: 'ARS', monto_total: 180000, cuotas: 3 },
    { id: nuevoId(), fecha: dia(sumarMeses(inicio, 2), 5), tarjeta_id: visa.id, categoria_id: cat('Tecnología').id, descripcion: 'Celular', moneda: 'ARS', monto_total: 900000, cuotas: 6 },
    { id: nuevoId(), fecha: dia(actual, 10), tarjeta_id: master.id, categoria_id: cat('Viajes').id, descripcion: 'Pasajes', moneda: 'ARS', monto_total: 600000, cuotas: 6 },
    { id: nuevoId(), fecha: dia(sumarMeses(inicio, 1), 2), tarjeta_id: visa.id, categoria_id: cat('Suscripciones').id, descripcion: 'Nube', moneda: 'USD', monto_total: 20, cuotas: 1 },
    { id: nuevoId(), fecha: dia(inicio, 3), tarjeta_id: master.id, categoria_id: cat('Suscripciones').id, descripcion: 'Spotify', moneda: 'ARS', monto_total: 6500, cuotas: 1, debito_automatico: true, fin: null },
  ];
  // Pago de las tarjetas del mes en curso.
  tr(dia(actual, 9), b1, null, visa, 245000, null, 'Resumen Visa');
  tr(dia(actual, 9), b2, null, master, 60000, null, 'Resumen Mastercard');

  const fijos: Fijo[] = [
    { id: nuevoId(), concepto: 'Aguinaldo', categoria_id: cat('Aguinaldo').id, moneda: 'ARS', monto: 1060000, frecuencia: 'cada_6', primer_mes: sumarMeses(actual, 1) },
    { id: nuevoId(), concepto: 'Sueldos', categoria_id: cat('Sueldo').id, moneda: 'ARS', monto: 1925000, frecuencia: 'mensual', primer_mes: null },
    { id: nuevoId(), concepto: 'Alquiler', categoria_id: cat('Vivienda').id, moneda: 'ARS', monto: 380000, frecuencia: 'mensual', primer_mes: null },
    { id: nuevoId(), concepto: 'Streaming', categoria_id: cat('Suscripciones').id, moneda: 'ARS', monto: 14000, frecuencia: 'mensual', primer_mes: null },
    { id: nuevoId(), concepto: 'Nube', categoria_id: cat('Suscripciones').id, moneda: 'USD', monto: 20, frecuencia: 'mensual', primer_mes: null },
  ];
  const anio = Number(hoy.slice(0, 4));
  // Débitos automáticos de cuenta: la luz (día 10) y el seguro (día 28).
  const debitos_cuenta: DebitoCuenta[] = [
    { id: nuevoId(), descripcion: 'Luz', categoria_id: cat('Servicios').id, cuenta_id: b1.id, monto: 48000, dia: 10, desde: inicio, fin: null },
    { id: nuevoId(), descripcion: 'Seguro del auto', categoria_id: cat('Auto').id, cuenta_id: b2.id, monto: 62000, dia: 28, desde: inicio, fin: null },
  ];
  for (let i = 0; i < 3; i++) {
    const m = sumarMeses(inicio, i);
    for (const d of debitos_cuenta) {
      movimientos.push({ id: nuevoId(), fecha: dia(m, d.dia!), categoria_id: d.categoria_id, cuenta_id: d.cuenta_id, monto: d.monto, descripcion: d.descripcion, debito_id: d.id });
    }
  }

  const metas: Meta[] = [
    { id: nuevoId(), nombre: 'Viaje a Brasil', cuenta_id: usdEf.id, moneda: 'USD', objetivo: 3000, fecha_limite: `${anio + 1}-07-31` },
    { id: nuevoId(), nombre: 'Fondo de emergencia', cuenta_id: pf.id, moneda: 'ARS', objetivo: 2500000, fecha_limite: `${anio + 1}-06-30` },
    { id: nuevoId(), nombre: 'Cambiar el auto', cuenta_id: cajaUsd.id, moneda: 'USD', objetivo: 5000, fecha_limite: `${anio + 1}-12-31` },
  ];

  const datos: Datos = {
    ajustes: { id: nuevoId(), mes_inicio: inicio, meses_promedio: 3, nombre: null, dolar_auto: false, tipo_dolar: 'bolsa' },
    categorias, cuentas, tarjetas, dolar_mensual, debitos_cuenta, movimientos, compras_tarjeta, traslados, fijos, metas,
  };
  // Los resúmenes de los meses anteriores se pagaron completos (si no, quedaría «saldo anterior»).
  const ctx = crearContexto(datos, hoy);
  for (let i = 0; i < 3; i++) {
    const m = sumarMeses(inicio, i);
    for (const [tarjetaId, total] of cuotasPorTarjeta(ctx, m)) {
      const t = tarjetas.find((x) => x.id === tarjetaId)!;
      tr(dia(m, 9), b1, null, t, Math.round(total * 100) / 100, null, `Resumen ${t.nombre}`);
    }
  }
  return datos;
}
