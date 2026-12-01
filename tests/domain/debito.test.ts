import { describe, expect, it } from 'vitest';
import { calcularTodo, crearContexto, infoCompra, validarCompra } from '../../src/domain';
import { armar, conDolarEjemplo, HOY } from './ayuda';

function escenario() {
  const a = conDolarEjemplo(armar());
  const suscr = a.cat('Suscripciones', 'gasto');
  const visa = a.tarjeta('Visa', 20);
  const debito = (fecha: string, monto: number, fin: string | null = null, moneda: 'ARS' | 'USD' = 'ARS') => {
    const c = a.compra(fecha, visa, suscr, monto, 1, moneda);
    c.debito_automatico = true;
    c.fin = fin;
    return c;
  };
  return { a, suscr, visa, debito };
}

describe('débito automático en tarjeta', () => {
  it('se cobra todos los meses desde el primer cierre, sin fin', () => {
    const e = escenario();
    const c = e.debito('2026-08-05', 15000); // antes del cierre (20) → desde sep 2026
    const info = infoCompra(c, e.visa, '2026-11-01');
    expect(info).toMatchObject({ debito: true, primera: '2026-09-01', ultima: null, valorCuota: 15000, pagadas: 3, faltan: 0, teFaltaPagar: 0, estado: 'en_curso' });

    const r = calcularTodo(e.a.datos, HOY);
    const porMes = Object.fromEntries(r.resumen.map((m) => [m.mes, m.porCategoria.get(e.suscr.id) ?? 0]));
    expect(porMes).toEqual({ '2026-08-01': 0, '2026-09-01': 15000, '2026-10-01': 15000, '2026-11-01': 15000 });
    expect(r.tarjetasMes.find((t) => t.tarjeta.id === e.visa.id)!.cuotas).toBe(15000);
    // Proyección: los 12 meses.
    expect(r.proyeccion.cuotasPorTarjeta.get(e.visa.id)).toEqual(Array(12).fill(15000));
    expect(r.proyeccion.gastos.find((f) => f.categoria.id === e.suscr.id)!.valores.every((v) => v >= 15000)).toBe(true);
  });

  it('dado de baja: se cobra hasta el último mes indicado', () => {
    const e = escenario();
    e.debito('2026-11-25', 9000, '2027-01-01'); // después del cierre → desde ene 2027, último ene 2027
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.proyeccion.cuotasPorTarjeta.get(e.visa.id)!.slice(0, 3)).toEqual([0, 9000, 0]);
  });

  it('con baja en el pasado queda como terminado', () => {
    const e = escenario();
    const c = e.debito('2026-08-05', 15000, '2026-10-01');
    const info = infoCompra(c, e.visa, '2026-11-01');
    expect(info.estado).toBe('pagada');
    expect(info.pagadas).toBe(2);
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.resumen.find((m) => m.mes === '2026-11-01')!.porCategoria.get(e.suscr.id) ?? 0).toBe(0);
  });

  it('en dólares usa el dólar de cada mes', () => {
    const e = escenario();
    e.debito('2026-08-05', 10, null, 'USD');
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.resumen.find((m) => m.mes === '2026-09-01')!.porCategoria.get(e.suscr.id)).toBe(15200);
    expect(r.resumen.find((m) => m.mes === '2026-11-01')!.porCategoria.get(e.suscr.id)).toBe(15780);
  });

  it('valida que la baja no sea anterior al primer cobro', () => {
    const e = escenario();
    const c = e.debito('2026-11-25', 9000, '2026-12-01'); // primer cobro: ene 2027
    expect(validarCompra(c, crearContexto(e.a.datos, HOY))).toContain('El último mes no puede ser anterior al primer cobro (ene 2027).');
    c.fin = null;
    expect(validarCompra(c, crearContexto(e.a.datos, HOY))).toEqual([]);
  });
});
