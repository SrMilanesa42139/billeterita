// Contrato con la planilla: valores de la sección 12 de la especificación.
// Usa tests/fixtures/demo.json, que se genera con:
//   npm run excel-a-json -- Control_Gastos_Personales_EJEMPLO.xlsx
// Si el fixture no existe, estos tests se saltean (el resto sí corre).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { calcularTodo, type Datos } from '../../src/domain';

const RUTA = new URL('../fixtures/demo.json', import.meta.url);
const hay = existsSync(RUTA);

describe.skipIf(!hay)('Sección 12 · planilla de ejemplo (hoy = 28/11/2026)', () => {
  const datos: Datos = hay ? JSON.parse(readFileSync(RUTA, 'utf8')) : ({} as Datos);
  const r = hay ? calcularTodo(datos, '2026-11-28') : (null as never);
  const cat = (n: string) => r.ctx.categorias.find((c) => c.nombre === n)!;
  const tj = (n: string) => r.ctx.tarjetas.find((t) => t.nombre === n)!;
  const nov = () => r.resumen.find((m) => m.mes === '2026-11-01')!;

  it('configuración', () => {
    expect(r.ctx.mesInicio).toBe('2026-08-01');
    expect(r.ctx.nEfectivo).toBe(3);
    expect(r.ctx.dolarHoy).toBe(1578);
  });

  it('12.1 saldos', () => {
    const esperado: Record<string, [number, number]> = {
      'Caja de ahorro Banco 1': [250000, 827340],
      'Caja de ahorro Banco 2': [120000, 358000],
      Efectivo: [40000, 147300],
      'Mercado Pago': [30000, 88000],
      'Dólares (efectivo)': [1500, 2300],
      'Caja de ahorro USD': [800, 1050],
      'Plazo fijo': [1000000, 1395000],
      'FCI / Money market': [600000, 484700],
    };
    for (const s of r.saldos.cuentas) {
      const e = esperado[s.cuenta.nombre];
      if (!e) continue;
      expect([s.cuenta.nombre, s.inicial, s.saldo]).toEqual([s.cuenta.nombre, ...e]);
    }
    expect(r.saldos.diaADia.pesos).toBeCloseTo(1420640, 2);
    expect(r.saldos.ahorros.pesos).toBeCloseTo(7166000, 2);
    expect(r.saldos.total.pesos).toBeCloseTo(8586640, 2);
    expect(r.saldos.total.dolares!).toBeCloseTo(5441.47, 2);
  });

  it('12.1 tarjetas en noviembre', () => {
    const visa = r.tarjetasMes.find((t) => t.tarjeta.nombre === 'Visa')!;
    const mc = r.tarjetasMes.find((t) => t.tarjeta.nombre === 'Mastercard')!;
    expect([visa.cuotas, visa.pagado, visa.falta]).toEqual([404960, 404960, 0]);
    expect([mc.cuotas, mc.pagado, mc.falta]).toEqual([60000, 60000, 0]);
  });

  it('12.2 compras con tarjeta', () => {
    const fila = (desc: string) => r.compras.find((c) => c.compra.descripcion === desc)!;
    expect(fila('Heladera').info).toMatchObject({ primera: '2026-09-01', ultima: '2027-08-01', faltan: 9 });
    expect(fila('Heladera').info.teFaltaPagar).toBeCloseTo(855000, 2);
    expect(fila('Zapatillas').info).toMatchObject({ primera: '2026-11-01', ultima: '2027-01-01', faltan: 2 });
    expect(fila('Celular').info).toMatchObject({ primera: '2026-11-01', ultima: '2027-04-01', faltan: 5 });
    expect(fila('Pasajes').info).toMatchObject({ primera: '2026-12-01', ultima: '2027-05-01', faltan: 6 });
  });

  it('12.3 resumen mensual', () => {
    const esp = [
      ['2026-08-01', 2029000, 1392000, 637000, 297000, 0],
      ['2026-09-01', 2251000, 1446700, 804300, 605000, 44400],
      ['2026-10-01', 2506750, 1525000, 981750, 164000, 45300],
      ['2026-11-01', 2158200, 1697060, 461140, 316600, 45560],
    ] as const;
    for (const [mes, ing, gas, sobro, ahorro, suscr] of esp) {
      const m = r.resumen.find((x) => x.mes === mes)!;
      expect(m.ingresos).toBeCloseTo(ing, 2);
      expect(m.gastos).toBeCloseTo(gas, 2);
      expect(m.teSobro).toBeCloseTo(sobro, 2);
      expect(m.ahorroNeto).toBeCloseTo(ahorro, 2);
      expect(m.porCategoria.get(cat('Suscripciones').id) ?? 0).toBeCloseTo(suscr, 2);
    }
    expect(nov().enCurso).toBe(true);
  });

  it('12.4 proyección', () => {
    const p = r.proyeccion;
    expect(p.meses[0]).toBe('2026-12-01');
    expect(p.totalIngresos[0]).toBeCloseTo(3403916.67, 2);
    expect(p.totalGastos[0]).toBeCloseTo(1915393.33, 2);
    expect(p.teSobraria[0]).toBeCloseTo(1488523.33, 2);
    expect(p.totales.ingresos).toBeCloseTo(30247000, 2);
    expect(p.totales.gastos).toBeCloseTo(19409720, 2);
    expect(p.totales.teSobraria).toBeCloseTo(10837280, 2);

    const fila = (n: string) => [...p.ingresos, ...p.gastos].find((f) => f.categoria.nombre === n)!;
    expect(fila('Supermercado').metodo).toBe('promedio');
    expect(fila('Supermercado').valores[0]).toBeCloseTo(252566.67, 2);
    expect(fila('Hogar').valores.slice(0, 9).every((v) => v === 95000)).toBe(true);
    expect(fila('Hogar').valores[11]).toBeCloseTo(63333.33, 2);
    expect(fila('Aguinaldo').valores[0]).toBe(1060000);
    expect(fila('Aguinaldo').valores[6]).toBe(1060000);
    expect(fila('Aguinaldo').total).toBe(2120000);
    expect(fila('Suscripciones').valores.every((v) => Math.abs(v - 45560) < 0.005)).toBe(true);

    expect(p.cuotasPorTarjeta.get(tj('Visa').id)![0]).toBeCloseTo(407260, 2);
    expect(p.cuotasPorTarjeta.get(tj('Mastercard').id)![0]).toBeCloseTo(160000, 2);
    expect(p.totalCuotas[0]).toBeCloseTo(567260, 2);
    expect(p.totales.cuotas).toBeCloseTo(2487260, 2);

    expect(p.plataHoy).toBeCloseTo(8586640, 2);
    expect(p.plataEstimada[11]).toBeCloseTo(19423920, 2);
  });

  it('12.5 metas y ¿te alcanza?', () => {
    const m = (n: string) => r.metas.find((x) => x.meta.nombre === n)!;
    const viaje = m('Viaje a Brasil');
    expect([viaje.yaTenes, Math.round(viaje.avance * 100), viaje.falta, viaje.estado]).toEqual([2300, 77, 700, 'vas_bien']);
    expect(viaje.necesitasPorMes!).toBeCloseTo(87.5, 2);
    expect(viaje.juntasPorMes).toBeCloseTo(200, 2);
    const fondo = m('Fondo de emergencia');
    expect([fondo.yaTenes, Math.round(fondo.avance * 100), fondo.falta, fondo.estado]).toEqual([1395000, 56, 1105000, 'vas_atrasado']);
    expect(fondo.necesitasPorMes!).toBeCloseTo(157857.14, 2);
    expect(fondo.juntasPorMes).toBeCloseTo(122666.67, 2);
    const auto = m('Cambiar el auto');
    expect([auto.yaTenes, Math.round(auto.avance * 100), auto.falta, auto.estado]).toEqual([1050, 21, 3950, 'vas_atrasado']);
    expect(auto.necesitasPorMes!).toBeCloseTo(303.85, 2);
    expect(auto.juntasPorMes).toBeCloseTo(83.33, 2);

    expect(r.teAlcanza.necesitasPorMes).toBeCloseTo(775401.37, 2);
    expect(r.teAlcanza.teSobrariaPromedio).toBeCloseTo(903106.67, 2);
    expect(r.teAlcanza.diferencia).toBeCloseTo(127705.29, 1);
    expect(r.teAlcanza.alcanza).toBe(true);
  });
});
