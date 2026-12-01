// Fase 6 · «Exportar, borrar todo e importar deja los mismos saldos».
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { datosDemo } from '../src/data/demo';
import { crearExcel, crearRespaldoJSON, leerRespaldoJSON } from '../src/data/respaldo';
import { planillaADatos } from '../src/data/planilla';
import { calcularTodo } from '../src/domain';

const HOY = '2026-11-28';

function resumenDe(r: ReturnType<typeof calcularTodo>) {
  return {
    total: r.saldos.total.pesos,
    cuentas: r.saldos.cuentas.map((s) => [s.cuenta.nombre, s.saldo, s.limiteDescubierto]),
    tarjetas: r.ctx.tarjetas.map((t) => [t.nombre, r.ctx.cuenta.get(t.cuenta_debito_id ?? "")?.nombre ?? null]),
    resumen: r.resumen.map((m) => [m.mes, m.ingresos, m.gastos, m.ahorroNeto]),
    proyeccion: Math.round(r.proyeccion.totales.teSobraria * 100) / 100,
    debitosCuenta: r.ctx.debitos.map((d) => [d.descripcion, d.dia, d.desde, d.fin, d.monto]),
    debitosPagados: r.ctx.movimientos.filter((m) => m.debito_id).length,
    debitos: r.compras.filter((c) => c.info.debito).map((c) => [c.compra.descripcion, c.info.primera, c.info.ultima, c.info.valorCuota]),
    metas: r.metas.map((m) => [m.meta.nombre, m.estado]),
  };
}

describe('respaldo', () => {
  const datos = datosDemo(HOY);
  const original = resumenDe(calcularTodo(datos, HOY));

  it('JSON: ida y vuelta exacta', () => {
    const texto = JSON.stringify(crearRespaldoJSON(datos));
    const vuelta = leerRespaldoJSON(texto);
    expect(resumenDe(calcularTodo(vuelta, HOY))).toEqual(original);
  });

  it('Excel: exportar y volver a importar deja los mismos saldos', async () => {
    const buf = await crearExcel(datos, HOY);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const { datos: vuelta, avisos } = planillaADatos(wb);
    expect(avisos).toEqual([]);
    expect(resumenDe(calcularTodo(vuelta, HOY))).toEqual(original);
  });

  it('rechaza archivos que no son respaldos', () => {
    expect(() => leerRespaldoJSON('{"hola":1}')).toThrow();
  });
});
