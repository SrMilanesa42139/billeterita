// Datos iniciales del asistente del primer uso (especificación §3.2). Todo es editable.

import type { Categoria, Cuenta, Moneda, Tarjeta, TipoCuenta } from '../domain/tipos';
import { nuevoId } from './acciones';

export const CATEGORIAS_INGRESO = [
  'Sueldo', 'Aguinaldo', 'Trabajos extra', 'Intereses y rendimientos', 'Ventas', 'Reintegros', 'Otros ingresos',
];

export const CATEGORIAS_GASTO = [
  'Vivienda', 'Servicios', 'Internet y celular', 'Supermercado', 'Comida afuera', 'Transporte', 'Auto',
  'Salud / Prepaga', 'Farmacia', 'Educación', 'Ropa', 'Hogar', 'Tecnología', 'Suscripciones', 'Ocio y salidas',
  'Viajes', 'Gimnasio y deporte', 'Cuidado personal', 'Mascotas', 'Regalos', 'Impuestos y comisiones', 'Préstamos',
  'Otros gastos',
];

export const CUENTAS_INICIALES: { nombre: string; tipo: TipoCuenta; moneda: Moneda }[] = [
  { nombre: 'Caja de ahorro Banco 1', tipo: 'dia_a_dia', moneda: 'ARS' },
  { nombre: 'Caja de ahorro Banco 2', tipo: 'dia_a_dia', moneda: 'ARS' },
  { nombre: 'Efectivo', tipo: 'dia_a_dia', moneda: 'ARS' },
  { nombre: 'Mercado Pago', tipo: 'dia_a_dia', moneda: 'ARS' },
  { nombre: 'Dólares (efectivo)', tipo: 'ahorro', moneda: 'USD' },
  { nombre: 'Caja de ahorro USD', tipo: 'ahorro', moneda: 'USD' },
  { nombre: 'Plazo fijo', tipo: 'ahorro', moneda: 'ARS' },
  { nombre: 'FCI / Money market', tipo: 'ahorro', moneda: 'ARS' },
];

export const TARJETAS_INICIALES = [
  { nombre: 'Visa', dia_cierre: 20 },
  { nombre: 'Mastercard', dia_cierre: 26 },
];

export function categoriasIniciales(): Categoria[] {
  return [
    ...CATEGORIAS_INGRESO.map((nombre, i): Categoria => ({ id: nuevoId(), nombre, tipo: 'ingreso', orden: i, archivada: false })),
    ...CATEGORIAS_GASTO.map((nombre, i): Categoria => ({ id: nuevoId(), nombre, tipo: 'gasto', orden: 100 + i, archivada: false })),
  ];
}

export function cuentasIniciales(): Cuenta[] {
  return CUENTAS_INICIALES.map((c, i) => ({ id: nuevoId(), ...c, saldo_inicial: 0, orden: i, archivada: false }));
}

export function tarjetasIniciales(): Tarjeta[] {
  return TARJETAS_INICIALES.map((t, i) => ({ id: nuevoId(), ...t, orden: i, archivada: false }));
}
