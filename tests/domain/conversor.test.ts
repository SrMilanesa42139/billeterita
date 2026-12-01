import { describe, expect, it } from 'vitest';
import { convertir, fmtDivisa, fmtPrecio, type Cotizacion } from '../../src/domain/conversor';

const c = (id: string, nombre: string, compra: number | null, venta: number | null): Cotizacion => ({
  id, moneda: id.split('-')[0], casa: id.split('-')[1], nombre, compra, venta, fecha: '2026-11-30T20:00:00Z',
});
const LISTA = [c('USD-blue', 'Dólar Blue', 1660, 1680), c('USD-bolsa', 'Dólar MEP', 1652.3, 1668.4), c('EUR-oficial', 'Euro', 1740, 1754), c('BRL-oficial', 'Real', 289.2, 289.4), c('USD-raro', 'Sin precio', null, null)];

describe('conversor de divisas', () => {
  it('pesos → dólar usa el precio de venta', () => {
    expect(convertir(168000, 'ARS', 'USD-blue', LISTA)!.resultado).toBe(100);
    expect(convertir(168000, 'ARS', 'USD-blue', LISTA)!.detalle).toEqual(['venta del Dólar Blue']);
  });
  it('dólar → pesos usa el precio de compra', () => {
    expect(convertir(100, 'USD-blue', 'ARS', LISTA)!.resultado).toBe(166000);
  });
  it('entre dos monedas pasa por pesos (compra de una, venta de la otra)', () => {
    const r = convertir(100, 'EUR-oficial', 'BRL-oficial', LISTA)!;
    expect(r.resultado).toBeCloseTo((100 * 1740) / 289.4, 6);
    expect(r.detalle).toEqual(['compra del Euro', 'venta del Real']);
  });
  it('misma moneda: igual; sin precio: null', () => {
    expect(convertir(5, 'ARS', 'ARS', LISTA)).toEqual({ resultado: 5, detalle: [] });
    expect(convertir(5, 'USD-raro', 'ARS', LISTA)).toBeNull();
    expect(convertir(5, 'ARS', 'XXX-no', LISTA)).toBeNull();
  });
  it('formatos', () => {
    expect(fmtDivisa(1234.5, 'USD')).toBe('US$ 1.234,50');
    expect(fmtDivisa(10.5, 'BRL')).toBe('R$ 10,50');
    expect(fmtPrecio(1668.4)).toBe('$ 1.668,40');
    expect(fmtPrecio(1.5552)).toBe('$ 1,5552');
    expect(fmtPrecio(null)).toBe('—');
  });
});
