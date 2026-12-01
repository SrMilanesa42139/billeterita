import { describe, expect, it } from 'vitest';
import { avisoSaldo, calcularTodo, descubiertoDe } from '../../src/domain';
import { armar, conDolarEjemplo, HOY } from './ayuda';

describe('descubierto en cuenta', () => {
  function escenario() {
    const a = conDolarEjemplo(armar());
    const gasto = a.cat('Supermercado', 'gasto');
    const banco = a.cuenta('Caja Banco 1', 'dia_a_dia', 'ARS', 100000);
    banco.limite_descubierto = 500000;
    const efectivo = a.cuenta('Efectivo', 'dia_a_dia', 'ARS', 50000);
    const usd = a.cuenta('Dólares', 'ahorro', 'USD', 1000);
    return { a, gasto, banco, efectivo, usd };
  }

  it('el saldo negativo resta del total y se informa el descubierto usado', () => {
    const e = escenario();
    e.a.mov('2026-11-10', e.gasto, e.banco, 300000); // banco: −200.000
    const r = calcularTodo(e.a.datos, HOY);
    const b = r.saldos.cuentas.find((s) => s.cuenta.id === e.banco.id)!;
    expect(b.saldo).toBe(-200000);
    expect(b.limiteDescubierto).toBe(500000);
    expect(b.descubiertoUsado).toBe(200000);
    expect(b.excedido).toBe(false);
    expect(r.saldos.total.pesos).toBe(-200000 + 50000 + 1000 * 1578);
    expect(r.saldos.total.descubiertoPesos).toBe(200000);
    expect(r.saldos.diaADia.descubiertoPesos).toBe(200000);
  });

  it('sin descubierto, un saldo negativo queda marcado como excedido', () => {
    const e = escenario();
    expect(descubiertoDe(e.efectivo, -10)).toEqual({ limiteDescubierto: null, descubiertoUsado: 10, excedido: true });
    expect(descubiertoDe(e.efectivo, 10)).toEqual({ limiteDescubierto: null, descubiertoUsado: 0, excedido: false });
    expect(descubiertoDe(e.banco, -500000).excedido).toBe(false);
    expect(descubiertoDe(e.banco, -500001).excedido).toBe(true);
  });

  it('avisos: nada si queda en positivo; aviso, info o pasado del límite', () => {
    const e = escenario();
    expect(avisoSaldo(e.efectivo, 0)).toBeNull();
    expect(avisoSaldo(e.efectivo, -20000)?.tono).toBe('aviso');
    expect(avisoSaldo(e.efectivo, -20000)?.texto).toContain('no tiene descubierto');
    expect(avisoSaldo(e.banco, -200000)).toEqual({ tono: 'info', texto: 'Usás $ 200.000 de tu descubierto de $ 500.000.' });
    expect(avisoSaldo(e.banco, -600000)?.tono).toBe('gasto');
  });
});
