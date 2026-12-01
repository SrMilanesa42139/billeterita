import { describe, expect, it } from 'vitest';
import {
  calcularTodo, crearContexto, infoCompra, infoTraslado, caeEn, valorFijo, entraSugerido, validarCompra, pagadoDeCompra,
  validarTraslado, validarMovimiento, fmtMes, teAlcanza,
} from '../../src/domain';
import { armar, conDolarEjemplo, HOY } from './ayuda';

// Escenario armado con los datos que da la especificación (sección 12) y la maqueta.
function escenario() {
  const a = conDolarEjemplo(armar());
  const sueldo = a.cat('Sueldo', 'ingreso');
  const aguinaldo = a.cat('Aguinaldo', 'ingreso');
  const hogar = a.cat('Hogar', 'gasto');
  const super_ = a.cat('Supermercado', 'gasto');
  const suscr = a.cat('Suscripciones', 'gasto');
  const tecno = a.cat('Tecnología', 'gasto');
  const ropa = a.cat('Ropa', 'gasto');
  const viajes = a.cat('Viajes', 'gasto');
  const b1 = a.cuenta('Caja de ahorro Banco 1', 'dia_a_dia', 'ARS', 250000);
  const b2 = a.cuenta('Caja de ahorro Banco 2', 'dia_a_dia', 'ARS', 120000);
  const usdEf = a.cuenta('Dólares (efectivo)', 'ahorro', 'USD', 1500);
  const cajaUsd = a.cuenta('Caja de ahorro USD', 'ahorro', 'USD', 800);
  const pf = a.cuenta('Plazo fijo', 'ahorro', 'ARS', 1000000);
  const visa = a.tarjeta('Visa', 20);
  const master = a.tarjeta('Mastercard', 26);
  return { a, sueldo, aguinaldo, hogar, super_, suscr, tecno, ropa, viajes, b1, b2, usdEf, cajaUsd, pf, visa, master };
}

describe('R3 · compras con tarjeta (sección 12.2)', () => {
  const casos: [string, string, 'Visa' | 'Mastercard', number, number, string, string, number, number][] = [
    ['Heladera', '2026-08-14', 'Visa', 1140000, 12, '2026-09-01', '2027-08-01', 9, 855000],
    ['Zapatillas', '2026-09-28', 'Mastercard', 180000, 3, '2026-11-01', '2027-01-01', 2, 120000],
    ['Celular', '2026-10-05', 'Visa', 900000, 6, '2026-11-01', '2027-04-01', 5, 750000],
    ['Pasajes', '2026-11-10', 'Mastercard', 600000, 6, '2026-12-01', '2027-05-01', 6, 600000],
  ];
  for (const [desc, fecha, tj, total, cuotas, primera, ultima, faltan, teFalta] of casos) {
    it(`${desc} ${fecha} ${tj} ${cuotas} cuotas`, () => {
      const e = escenario();
      const t = tj === 'Visa' ? e.visa : e.master;
      const c = e.a.compra(fecha, t, e.hogar, total, cuotas);
      const info = infoCompra(c, t, '2026-11-01');
      expect(info.primera).toBe(primera);
      expect(info.ultima).toBe(ultima);
      expect(info.faltan).toBe(faltan);
      expect(info.teFaltaPagar).toBeCloseTo(teFalta, 2);
    });
  }

  it('maqueta: $ 240.000 en 6 con Visa el 28/11 → ene a jun 2027, cuotas de $ 40.000', () => {
    const e = escenario();
    const c = e.a.compra('2026-11-28', e.visa, e.tecno, 240000, 6);
    const info = infoCompra(c, e.visa, '2026-11-01');
    expect(fmtMes(info.primera)).toBe('ene 2027');
    expect(fmtMes(info.ultima!)).toBe('jun 2027');
    expect(info.valorCuota).toBe(40000);
    expect(info.estado).toBe('en_curso');
  });

  it('día de cierre vacío = 31 y compras pagadas', () => {
    const e = escenario();
    const t = e.a.tarjeta('Amex', null);
    const c = e.a.compra('2026-05-31', t, e.hogar, 3000, 3);
    const info = infoCompra(c, t, '2026-11-01');
    expect(info.cierre).toBe(31);
    expect(info.primera).toBe('2026-06-01');
    expect(info.estado).toBe('pagada');
    expect(info.teFaltaPagar).toBe(0);
  });

  it('cuotas en USD usan el dólar del mes', () => {
    const e = escenario();
    e.a.compra('2026-10-10', e.visa, e.suscr, 20, 1, 'USD');
    const r = calcularTodo(e.a.datos, HOY);
    const nov = r.resumen.find((m) => m.mes === '2026-11-01')!;
    expect(nov.porCategoria.get(e.suscr.id)).toBe(20 * 1578);
  });
});

describe('R4 · traslados', () => {
  it('clasifica y calcula «entra»', () => {
    const e = escenario();
    const ctx = () => crearContexto(e.a.datos, HOY);
    const compraUsd = e.a.traslado('2026-11-28', e.b2, e.usdEf, 316600);
    const i1 = infoTraslado(compraUsd, ctx());
    expect(i1.clase).toBe('pasaste_a_ahorro');
    expect(i1.entra).toBeCloseTo(200.63, 2); // maqueta: «serían US$ 200,63»
    expect(i1.valorPesos).toBe(316600);
    expect(i1.ahorroNeto).toBe(316600);

    const venta = e.a.traslado('2026-10-15', e.usdEf, e.b1, 100);
    const i2 = infoTraslado(venta, ctx());
    expect(i2.clase).toBe('sacaste_de_ahorro');
    expect(i2.entra).toBe(156500);
    expect(i2.ahorroNeto).toBe(-156500);

    const pago = e.a.traslado('2026-11-09', e.b1, e.visa, 404960);
    expect(infoTraslado(pago, ctx()).clase).toBe('pago_tarjeta');
    expect(infoTraslado(pago, ctx()).ahorroNeto).toBe(0);

    const entre = e.a.traslado('2026-11-09', e.b1, e.b2, 1000);
    expect(infoTraslado(entre, ctx()).clase).toBe('entre_cuentas');

    const conEntra = e.a.traslado('2026-11-28', e.b2, e.usdEf, 316600, 200);
    expect(infoTraslado(conEntra, ctx()).entra).toBe(200);
  });

  it('entraSugerido', () => {
    expect(entraSugerido(100, 'ARS', 'ARS', 1578)).toBe(100);
    expect(entraSugerido(100, 'USD', 'ARS', 1578)).toBe(157800);
    expect(entraSugerido(157800, 'ARS', 'USD', 1578)).toBe(100);
    expect(entraSugerido(100, 'ARS', 'USD', 0)).toBe(0);
  });
});

describe('R5 · saldos', () => {
  it('saldo = inicial + entró − salió, solo dentro del período', () => {
    const e = escenario();
    e.a.mov('2026-08-05', e.sueldo, e.b1, 1000000);
    e.a.mov('2026-08-06', e.super_, e.b1, 85000);
    e.a.mov('2026-07-30', e.super_, e.b1, 99999); // antes de mes_inicio: no cuenta
    e.a.mov('2026-12-01', e.super_, e.b1, 99999); // futuro: no cuenta
    e.a.traslado('2026-09-10', e.b1, e.usdEf, 304000, 200);
    const r = calcularTodo(e.a.datos, HOY);
    const b1 = r.saldos.cuentas.find((s) => s.cuenta.id === e.b1.id)!;
    expect(b1.entro).toBe(1000000);
    expect(b1.salio).toBe(85000 + 304000);
    expect(b1.saldo).toBe(250000 + 1000000 - 85000 - 304000);
    const usd = r.saldos.cuentas.find((s) => s.cuenta.id === e.usdEf.id)!;
    expect(usd.saldo).toBe(1700);
    expect(usd.enPesos).toBe(1700 * 1578);
    expect(r.saldos.total.pesos).toBe(
      b1.saldo + 120000 + 1700 * 1578 + 800 * 1578 + 1000000,
    );
  });
});

describe('R6 · tarjetas este mes', () => {
  it('cuotas del mes vs. pagos', () => {
    const e = escenario();
    e.a.compra('2026-08-14', e.visa, e.hogar, 1140000, 12);
    e.a.compra('2026-10-05', e.visa, e.tecno, 900000, 6);
    e.a.compra('2026-09-28', e.master, e.ropa, 180000, 3);
    // Resúmenes de sep y oct pagados completos.
    e.a.traslado('2026-09-10', e.b1, e.visa, 95000);
    e.a.traslado('2026-10-10', e.b1, e.visa, 95000);
    e.a.traslado('2026-11-09', e.b1, e.visa, 200000);
    const r = calcularTodo(e.a.datos, HOY);
    const visa = r.tarjetasMes.find((t) => t.tarjeta.id === e.visa.id)!;
    expect(visa.cuotas).toBe(245000);
    expect(visa.saldoAnterior).toBe(0);
    expect(visa.pagado).toBe(200000);
    expect(visa.falta).toBe(45000);
    expect(visa.ultimoPago).toBe('2026-11-09');
    const mc = r.tarjetasMes.find((t) => t.tarjeta.id === e.master.id)!;
    expect(mc.cuotas).toBe(60000);
    expect(mc.falta).toBe(60000);
  });

  it('lo que no se pagó (por ejemplo, el mínimo) pasa como saldo anterior', () => {
    const e = escenario();
    e.a.compra('2026-08-14', e.visa, e.hogar, 1140000, 12); // 95.000 por mes desde sep
    e.a.traslado('2026-09-10', e.b1, e.visa, 95000); // sep: pagado completo
    e.a.traslado('2026-10-10', e.b1, e.visa, 20000); // oct: pagó el mínimo → quedan 75.000
    const r = calcularTodo(e.a.datos, HOY);
    const visa = r.tarjetasMes.find((t) => t.tarjeta.id === e.visa.id)!;
    expect(visa.saldoAnterior).toBe(75000);
    expect(visa.cuotas).toBe(95000);
    expect(visa.falta).toBe(170000);
  });

  it('pagar de más deja saldo a favor para el mes siguiente', () => {
    const e = escenario();
    e.a.compra('2026-08-14', e.visa, e.hogar, 1140000, 12);
    e.a.traslado('2026-09-10', e.b1, e.visa, 95000);
    e.a.traslado('2026-10-10', e.b1, e.visa, 120000); // 25.000 de más
    const visa = calcularTodo(e.a.datos, HOY).tarjetasMes.find((t) => t.tarjeta.id === e.visa.id)!;
    expect(visa.saldoAnterior).toBe(-25000);
    expect(visa.falta).toBe(70000);
  });

  it('cuota debitada de una compra puntual', () => {
    const e = escenario();
    const heladera = e.a.compra('2026-11-14', e.visa, e.hogar, 1140000, 12); // primera cuota: dic
    const otra = e.a.compra('2026-11-15', e.visa, e.tecno, 300000, 3);
    const pago = e.a.traslado('2026-11-20', e.b1, e.visa, 95000);
    pago.compra_id = heladera.id;
    const ctx = crearContexto(e.a.datos, HOY);
    expect(pagadoDeCompra(ctx, heladera.id)).toBe(95000);
    expect(pagadoDeCompra(ctx, otra.id)).toBe(0);
    expect(pagadoDeCompra(ctx, heladera.id, '2026-12-01')).toBe(0);
  });
});

describe('R7 / R8 · resumen y promedio', () => {
  it('suma movimientos y cuotas por categoría; promedio de meses terminados', () => {
    const e = escenario();
    e.a.compra('2026-08-14', e.visa, e.hogar, 1140000, 12); // 95.000 desde sep
    e.a.mov('2026-08-03', e.super_, e.b1, 250000);
    e.a.mov('2026-09-03', e.super_, e.b1, 252700);
    e.a.mov('2026-10-03', e.super_, e.b1, 255000);
    e.a.mov('2026-11-03', e.super_, e.b1, 260000);
    e.a.mov('2026-08-01', e.sueldo, e.b1, 1500000);
    e.a.traslado('2026-08-10', e.b1, e.pf, 100000);
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.resumen.map((m) => m.mes)).toEqual(['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01']);
    expect(r.resumen[3].enCurso).toBe(true);
    const ago = r.resumen[0];
    expect(ago.ingresos).toBe(1500000);
    expect(ago.gastos).toBe(250000);
    expect(ago.teSobro).toBe(1250000);
    expect(ago.ahorroNeto).toBe(100000);
    expect(ago.pctAhorro).toBeCloseTo(100000 / 1500000);
    expect(r.resumen[1].porCategoria.get(e.hogar.id)).toBe(95000);

    const super_ = r.proyeccion.gastos.find((f) => f.categoria.id === e.super_.id)!;
    expect(super_.metodo).toBe('promedio');
    expect(super_.promedio).toBeCloseTo(252566.67, 2); // sección 12.4
    expect(super_.valores[0]).toBeCloseTo(252566.67, 2);

    // Hogar: promedio 63.333,33 vs. cuota 95.000 → 95.000 de dic 2026 a ago 2027; 63.333,33 en nov 2027.
    const hogar = r.proyeccion.gastos.find((f) => f.categoria.id === e.hogar.id)!;
    expect(hogar.promedio).toBeCloseTo(63333.33, 2);
    expect(hogar.valores.slice(0, 9).every((v) => v === 95000)).toBe(true);
    expect(hogar.valores[11]).toBeCloseTo(63333.33, 2);
  });

  it('sin meses terminados → «Sin datos»', () => {
    const e = escenario();
    e.a.datos.ajustes!.mes_inicio = '2026-11-01';
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.proyeccion.gastos.every((f) => f.metodo === 'sin_datos')).toBe(true);
  });
});

describe('R9 · fijos', () => {
  it('Aguinaldo cada 6 meses desde dic 2026 → dic y jun', () => {
    const e = escenario();
    const f = e.a.fijo('Aguinaldo', e.aguinaldo, 1060000, 'cada_6', '2026-12-01');
    const mesActual = '2026-11-01';
    expect(caeEn(f, '2026-12-01', mesActual)).toBe(true);
    expect(caeEn(f, '2027-01-01', mesActual)).toBe(false);
    expect(caeEn(f, '2027-06-01', mesActual)).toBe(true);
    const r = calcularTodo(e.a.datos, HOY);
    const fila = r.proyeccion.ingresos.find((x) => x.categoria.id === e.aguinaldo.id)!;
    expect(fila.metodo).toBe('fijos');
    expect(fila.total).toBe(2120000);
  });

  it('Suscripciones: 14.000 + US$ 20 × 1.578 = 45.560 por mes', () => {
    const e = escenario();
    e.a.fijo('Streaming', e.suscr, 14000, 'mensual');
    e.a.fijo('Nube', e.suscr, 20, 'mensual', null, 'USD');
    const r = calcularTodo(e.a.datos, HOY);
    const fila = r.proyeccion.gastos.find((x) => x.categoria.id === e.suscr.id)!;
    expect(fila.valores.every((v) => v === 45560)).toBe(true);
  });

  it('una sola vez y anual; primer mes vacío = mes que viene', () => {
    const e = escenario();
    const uno = e.a.fijo('Patente', e.hogar, 1000, 'una_vez', '2027-03-01');
    const anual = e.a.fijo('Seguro', e.hogar, 1000, 'anual');
    const ma = '2026-11-01';
    const dolar = () => 1578;
    expect(valorFijo(uno, '2027-03-01', ma, dolar)).toBe(1000);
    expect(valorFijo(uno, '2028-03-01', ma, dolar)).toBe(0);
    expect(caeEn(anual, '2026-12-01', ma)).toBe(true);
    expect(caeEn(anual, '2027-12-01', ma)).toBe(true);
    expect(caeEn(anual, '2027-06-01', ma)).toBe(false);
  });
});

describe('R10 · proyección', () => {
  it('plata total estimada acumula «te sobraría»', () => {
    const e = escenario();
    e.a.fijo('Sueldo', e.sueldo, 1000000, 'mensual');
    e.a.fijo('Alquiler', e.hogar, 400000, 'mensual');
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.proyeccion.teSobraria[0]).toBe(600000);
    expect(r.proyeccion.plataEstimada[11]).toBe(r.saldos.total.pesos + 12 * 600000);
    expect(r.proyeccion.totales.teSobraria).toBe(7200000);
  });

  it('cuotas por tarjeta', () => {
    const e = escenario();
    e.a.compra('2026-11-10', e.master, e.viajes, 600000, 6);
    e.a.compra('2026-09-28', e.master, e.ropa, 180000, 3);
    const r = calcularTodo(e.a.datos, HOY);
    expect(r.proyeccion.cuotasPorTarjeta.get(e.master.id)![0]).toBe(160000); // sección 12.4
  });
});

describe('R11 · metas (sección 12.5)', () => {
  function conMetas() {
    const e = escenario();
    // Variación de los últimos 3 meses terminados: US$ 200/mes, $ 122.666,67/mes y US$ 83,33/mes.
    for (const m of ['08', '09', '10', '11']) e.a.traslado(`2026-${m}-20`, e.b1, e.usdEf, 300000, 200);
    e.a.traslado('2026-08-20', e.b1, e.pf, 120000);
    e.a.traslado('2026-09-20', e.b1, e.pf, 120000);
    e.a.traslado('2026-10-20', e.b1, e.pf, 128000);
    e.a.traslado('2026-11-20', e.b1, e.pf, 27000);
    e.a.traslado('2026-09-21', e.b1, e.cajaUsd, 380000, 250);
    const viaje = e.a.meta('Viaje a Brasil', e.usdEf, 'USD', 3000, '2027-07-31');
    const fondo = e.a.meta('Fondo de emergencia', e.pf, 'ARS', 2500000, '2027-06-30');
    const auto = e.a.meta('Cambiar el auto', e.cajaUsd, 'USD', 5000, '2027-12-31');
    return { e, viaje, fondo, auto };
  }

  it('ya tenés, avance, falta, necesitás, juntás y estado', () => {
    const { e, viaje, fondo, auto } = conMetas();
    const r = calcularTodo(e.a.datos, HOY);
    const m = (id: string) => r.metas.find((x) => x.meta.id === id)!;

    expect(m(viaje.id).yaTenes).toBe(2300);
    expect(Math.round(m(viaje.id).avance * 100)).toBe(77);
    expect(m(viaje.id).falta).toBe(700);
    expect(m(viaje.id).necesitasPorMes).toBeCloseTo(87.5, 2);
    expect(m(viaje.id).juntasPorMes).toBeCloseTo(200, 2);
    expect(m(viaje.id).estado).toBe('vas_bien');

    expect(m(fondo.id).yaTenes).toBe(1395000);
    expect(Math.round(m(fondo.id).avance * 100)).toBe(56);
    expect(m(fondo.id).necesitasPorMes).toBeCloseTo(157857.14, 2);
    expect(m(fondo.id).juntasPorMes).toBeCloseTo(122666.67, 2);
    expect(m(fondo.id).estado).toBe('vas_atrasado');

    expect(m(auto.id).yaTenes).toBe(1050);
    expect(Math.round(m(auto.id).avance * 100)).toBe(21);
    expect(m(auto.id).necesitasPorMes).toBeCloseTo(303.85, 2);
    expect(m(auto.id).juntasPorMes).toBeCloseTo(83.33, 2);
    expect(m(auto.id).estado).toBe('vas_atrasado');

    // ¿Te alcanza? con el promedio de la sección 12.4 (903.106,67).
    const t = teAlcanza(r.metas, 10837280 / 12);
    expect(t.necesitasPorMes).toBeCloseTo(775401.37, 2);
    expect(t.diferencia).toBeCloseTo(127705.29, 1);
    expect(t.alcanza).toBe(true);
  });

  it('cumplida, falta la fecha, vencida y «todos tus ahorros»', () => {
    const e = escenario();
    const cumplida = e.a.meta('Chica', e.pf, 'ARS', 500000, '2027-01-01');
    const sinFecha = e.a.meta('Sin fecha', null, 'ARS', 99000000, null);
    const vencida = e.a.meta('Vieja', e.usdEf, 'USD', 99999, '2026-10-31');
    const r = calcularTodo(e.a.datos, HOY);
    const m = (id: string) => r.metas.find((x) => x.meta.id === id)!;
    expect(m(cumplida.id).estado).toBe('cumplida');
    expect(m(sinFecha.id).estado).toBe('falta_fecha');
    expect(m(sinFecha.id).yaTenes).toBe(r.saldos.ahorros.pesos);
    expect(m(vencida.id).estado).toBe('vencida');
  });
});

describe('R12 · validaciones', () => {
  it('avisa los errores típicos', () => {
    const e = escenario();
    const ctx = crearContexto(e.a.datos, HOY);
    expect(validarMovimiento({ fecha: '2026-11-28', monto: 0, categoria_id: e.super_.id, cuenta_id: e.b1.id }, ctx)).toContain('El monto tiene que ser mayor a 0.');
    expect(validarMovimiento({ fecha: '1999-12-31', monto: 10, categoria_id: e.super_.id, cuenta_id: e.b1.id }, ctx)).toContain('La fecha es anterior al año 2000.');
    expect(validarMovimiento({ fecha: '2026-11-28', monto: 10, categoria_id: e.super_.id, cuenta_id: e.b1.id }, ctx)).toEqual([]);
    expect(validarCompra({ fecha: '2026-11-28', monto_total: 10, cuotas: 3, tarjeta_id: e.visa.id, categoria_id: e.sueldo.id }, ctx)).toContain('La categoría de una compra tiene que ser de gasto.');
    expect(validarTraslado({ fecha: '2026-11-28', sale: 10, desde_cuenta_id: e.b1.id, hacia_cuenta_id: e.b1.id, hacia_tarjeta_id: null }, ctx)).toContain('«Desde» y «Hacia» no pueden ser la misma cuenta.');
  });
});
