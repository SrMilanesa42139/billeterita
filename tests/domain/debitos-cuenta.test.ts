import { describe, expect, it } from 'vitest';
import { calcularTodo, crearContexto, debitosDelMes, debitosParaAvisar, fechaDebito, validarDebito, type DebitoCuenta } from '../../src/domain';
import { armar, conDolarEjemplo } from './ayuda';

function escenario(hoy = '2026-11-28') {
  const a = conDolarEjemplo(armar());
  const servicios = a.cat('Servicios', 'gasto');
  const sueldo = a.cat('Sueldo', 'ingreso');
  const banco = a.cuenta('Santander', 'dia_a_dia', 'ARS', 500000);
  const usd = a.cuenta('Caja USD', 'ahorro', 'USD', 1000);
  const debito = (descripcion: string, monto: number, dia: number | null, desde = '2026-08-01', fin: string | null = null, cuenta = banco): DebitoCuenta => {
    const d: DebitoCuenta = { id: `deb-${descripcion}`, descripcion, categoria_id: servicios.id, cuenta_id: cuenta.id, monto, dia, desde, fin };
    a.datos.debitos_cuenta.push(d);
    return d;
  };
  const debitado = (d: DebitoCuenta, fecha: string, monto = d.monto) =>
    a.datos.movimientos.push({ id: `mov-${d.id}-${fecha}`, fecha, categoria_id: d.categoria_id, cuenta_id: d.cuenta_id, monto, descripcion: d.descripcion, debito_id: d.id });
  return { a, hoy, servicios, sueldo, banco, usd, debito, debitado };
}

describe('débitos automáticos de cuenta', () => {
  it('fecha del débito: el 31 en un mes de 30 cae el 30; sin día, null', () => {
    const e = escenario();
    expect(fechaDebito(e.debito('Luz', 1, 31), '2026-11-01')).toBe('2026-11-30');
    expect(fechaDebito(e.debito('Gas', 1, 31), '2027-02-01')).toBe('2027-02-28');
    expect(fechaDebito(e.debito('Seguro', 1, null), '2026-11-01')).toBeNull();
  });

  it('estado del mes: pagado, vencido, hoy, mañana, próximo y sin fecha', () => {
    const e = escenario('2026-11-20');
    const luz = e.debito('Luz', 48000, 10);
    e.debitado(luz, '2026-11-10');
    e.debito('Gas', 20000, 15);
    e.debito('Agua', 9000, 20);
    e.debito('Seguro', 62000, 21);
    e.debito('Prepaga', 150000, 28);
    e.debito('Cable', 15000, null);
    e.debito('Viejo', 1, 5, '2026-01-01', '2026-10-01'); // dado de baja: no aparece
    const estados = debitosDelMes(crearContexto(e.a.datos, e.hoy));
    expect(estados.map((x) => [x.debito.descripcion, x.cuando])).toEqual([
      ['Luz', 'pagado'],
      ['Gas', 'vencido'],
      ['Agua', 'hoy'],
      ['Seguro', 'manana'],
      ['Prepaga', 'proximo'],
      ['Cable', 'sin_fecha'],
    ]);
  });

  it('avisa mañana y hoy (también si mañana es el mes que viene), salvo que ya esté debitado', () => {
    const e = escenario('2026-11-30');
    const luz = e.debito('Luz', 48000, 1); // 1/12 → mañana
    e.debito('Gas', 20000, 30); // hoy
    const agua = e.debito('Agua', 9000, 31); // en noviembre cae el 30 → hoy
    e.debitado(agua, '2026-11-29');
    e.debito('Cable', 15000, null);
    const avisos = debitosParaAvisar(crearContexto(e.a.datos, e.hoy));
    expect(avisos.map((x) => [x.debito.descripcion, x.cuando, x.fecha])).toEqual([
      ['Gas', 'hoy', '2026-11-30'],
      ['Luz', 'manana', '2026-12-01'],
    ]);
    expect(luz.id).toBeTruthy();
  });

  it('«Debitado» descuenta de la cuenta (es un gasto) y la proyección cuenta el débito cada mes', () => {
    const e = escenario();
    const luz = e.debito('Luz', 48000, 10);
    e.debitado(luz, '2026-11-10', 51000); // el banco cobró un poco más
    const r = calcularTodo(e.a.datos, e.hoy);
    expect(r.saldos.cuentas.find((s) => s.cuenta.id === e.banco.id)!.saldo).toBe(500000 - 51000);
    expect(r.resumen.find((m) => m.mes === '2026-11-01')!.porCategoria.get(e.servicios.id)).toBe(51000);
    const fila = r.proyeccion.gastos.find((f) => f.categoria.id === e.servicios.id)!;
    expect(fila.valores.every((v) => v >= 48000)).toBe(true);
  });

  it('en dólares, la proyección usa el dólar del mes', () => {
    const e = escenario();
    e.debito('Nube', 10, 5, '2026-08-01', null, e.usd);
    const r = calcularTodo(e.a.datos, e.hoy);
    expect(r.proyeccion.gastos.find((f) => f.categoria.id === e.servicios.id)!.valores[0]).toBe(15780);
  });

  it('valida lo necesario', () => {
    const e = escenario();
    const ctx = crearContexto(e.a.datos, e.hoy);
    const ok = { descripcion: 'Luz', monto: 1000, cuenta_id: e.banco.id, categoria_id: e.servicios.id, dia: 10, desde: '2026-11-01', fin: null };
    expect(validarDebito(ok, ctx)).toEqual([]);
    expect(validarDebito({ ...ok, dia: 32 }, ctx)).toContain('El día de débito va de 1 a 31.');
    expect(validarDebito({ ...ok, categoria_id: e.sueldo.id }, ctx)).toContain('La categoría tiene que ser de gasto.');
    expect(validarDebito({ ...ok, fin: '2026-10-01' }, ctx)).toContain('El último mes no puede ser anterior al primero.');
  });
});
