import { describe, expect, it } from 'vitest';
import {
  crearDolar, fmtARS, fmtFecha, fmtMes, fmtUSD, formatearMientrasEscribe, leerMonto, mes, mesesEntre, rangoMeses,
  sumar, sumarMeses, crearContexto,
} from '../../src/domain';
import { armar, HOY } from './ayuda';

describe('fechas', () => {
  it('mes() devuelve el primer día', () => {
    expect(mes('2026-11-28')).toBe('2026-11-01');
  });
  it('mesesEntre y sumarMeses', () => {
    expect(mesesEntre('2026-08-01', '2026-11-01')).toBe(3);
    expect(mesesEntre('2026-11-01', '2027-07-31')).toBe(8);
    expect(mesesEntre('2026-12-01', '2026-11-01')).toBe(-1);
    expect(sumarMeses('2026-11-01', 2)).toBe('2027-01-01');
    expect(sumarMeses('2027-01-01', -1)).toBe('2026-12-01');
    expect(sumarMeses('2026-09-01', 11)).toBe('2027-08-01');
  });
  it('rangoMeses incluye los extremos', () => {
    expect(rangoMeses('2026-08-01', '2026-11-01')).toEqual(['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01']);
    expect(rangoMeses('2026-12-01', '2026-11-01')).toEqual([]);
  });
  it('N efectivo', () => {
    const a = armar();
    expect(crearContexto(a.datos, HOY).nEfectivo).toBe(3);
    a.datos.ajustes!.mes_inicio = '2026-10-01';
    expect(crearContexto(a.datos, HOY).nEfectivo).toBe(1);
    a.datos.ajustes!.mes_inicio = '2026-12-01';
    expect(crearContexto(a.datos, HOY).nEfectivo).toBe(0);
  });
});

describe('dinero (R13)', () => {
  it('suma en centavos sin errores de coma flotante', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(sumar([0.1, 0.2])).toBe(0.3);
    expect(sumar([1234.56, -0.56, 0.01])).toBe(1234.01);
  });
  it('formato es-AR', () => {
    expect(fmtARS(1234567)).toBe('$ 1.234.567');
    expect(fmtARS(-461140)).toBe('−$ 461.140');
    expect(fmtUSD(1234.56)).toBe('US$ 1.234,56');
    expect(fmtUSD(5441.47)).toBe('US$ 5.441,47');
    expect(fmtFecha('2026-08-14')).toBe('14/08/2026');
    expect(fmtMes('2026-11-01')).toBe('nov 2026');
  });
  it('lee montos escritos', () => {
    expect(leerMonto('85.000')).toBe(85000);
    expect(leerMonto('1.234,56')).toBe(1234.56);
    expect(leerMonto('12,5')).toBe(12.5);
    expect(leerMonto('$ 1500')).toBe(1500);
    expect(leerMonto('200.63')).toBe(200.63);
    expect(leerMonto('abc')).toBeNull();
    expect(leerMonto('')).toBeNull();
  });
  it('formatea mientras se escribe', () => {
    expect(formatearMientrasEscribe('85000')).toBe('85.000');
    expect(formatearMientrasEscribe('1234567,891')).toBe('1.234.567,89');
    expect(formatearMientrasEscribe('85.0001')).toBe('850.001');
    expect(formatearMientrasEscribe('12.5')).toBe('12,5');
  });
});

describe('R1 · dólar del mes', () => {
  const d = crearDolar([
    { id: '1', mes: '2026-09-01', valor: 1520 },
    { id: '2', mes: '2026-08-01', valor: 1480 },
    { id: '3', mes: '2026-11-01', valor: 1578 },
  ]);
  it('usa el último ≤ M', () => {
    expect(d('2026-08-01')).toBe(1480);
    expect(d('2026-10-01')).toBe(1520);
    expect(d('2026-11-01')).toBe(1578);
  });
  it('meses futuros usan el último cargado (sin suba)', () => {
    expect(d('2027-11-01')).toBe(1578);
  });
  it('antes del primero usa el primero; sin datos, 0', () => {
    expect(d('2026-01-01')).toBe(1480);
    expect(crearDolar([])('2026-11-01')).toBe(0);
  });
  it('ignora los borrados', () => {
    const x = crearDolar([{ id: '1', mes: '2026-11-01', valor: 1600, deleted_at: '2026-11-02' }, { id: '2', mes: '2026-10-01', valor: 1565 }]);
    expect(x('2026-11-01')).toBe(1565);
  });
});
