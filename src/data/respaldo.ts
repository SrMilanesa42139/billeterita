// Respaldo: exportar a Excel (mismas hojas que la planilla, se puede volver a importar) y a JSON.

import type ExcelJS from 'exceljs';
import { datosParaExportar } from './acciones';
import { calcularTodo } from '../domain';
import type { Datos } from '../domain/tipos';
import { NOMBRE_FRECUENCIA } from '../domain/fijos';
import { NOMBRE_METODO } from '../domain/proyeccion';
import { NOMBRE_ESTADO } from '../domain/metas';
import { fmtMes } from '../domain/dinero';
import { hoyLocal } from '../domain/fechas';

export const FORMATO_RESPALDO = 'billeterita-respaldo';

export interface Respaldo {
  formato: typeof FORMATO_RESPALDO;
  version: 1;
  exportado: string;
  datos: Datos;
}

export function crearRespaldoJSON(d: Datos): Respaldo {
  return { formato: FORMATO_RESPALDO, version: 1, exportado: new Date().toISOString(), datos: datosParaExportar(d) };
}

export function leerRespaldoJSON(texto: string): Datos {
  const j = JSON.parse(texto) as Partial<Respaldo> & Partial<Datos>;
  const datos = (j.formato === FORMATO_RESPALDO ? j.datos : j) as Datos;
  const listas: (keyof Datos)[] = ['categorias', 'cuentas', 'tarjetas', 'dolar_mensual', 'movimientos', 'compras_tarjeta', 'traslados', 'fijos', 'metas'];
  if (!datos || !listas.every((k) => Array.isArray(datos[k]))) throw new Error('El archivo no es un respaldo de Billeterita.');
  return datos;
}

/** Descarga (o comparte, en el iPhone) un archivo generado. */
export async function bajarArchivo(nombre: string, contenido: BlobPart, tipo: string): Promise<void> {
  const blob = new Blob([contenido], { type: tipo });
  const archivo = new File([blob], nombre, { type: tipo });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const esIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (esIOS && nav.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const AZUL = 'FF1D4ED8';

function encabezado(ws: ExcelJS.Worksheet, fila: number, titulos: string[]) {
  const r = ws.getRow(fila);
  titulos.forEach((t, i) => {
    const c = r.getCell(i + 1);
    c.value = t;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
  });
}

const fechaExcel = (f: string | null | undefined) => (f ? new Date(`${f.slice(0, 10)}T00:00:00Z`) : null);

/** Genera el Excel de respaldo. Las hojas de carga tienen el mismo formato que la planilla original. */
export async function crearExcel(d: Datos, hoy = hoyLocal()): Promise<ArrayBuffer> {
  const { default: ExcelJSmod } = await import('exceljs');
  const wb = new ExcelJSmod.Workbook();
  wb.creator = 'Billeterita';
  const x = datosParaExportar(d);
  const r = calcularTodo(d, hoy);
  const nombreCat = (id: string) => r.ctx.categoria.get(id)?.nombre ?? '';
  const nombreCta = (id: string | null) => (id ? (r.ctx.cuenta.get(id)?.nombre ?? '') : '');
  const nombreTj = (id: string | null) => (id ? (r.ctx.tarjeta.get(id)?.nombre ?? '') : '');
  const fmtFecha = 'dd/mm/yyyy';
  const fmtPesos = '#,##0.00';

  // ---------- Configuración ----------
  const conf = wb.addWorksheet('Configuración');
  conf.getCell('B2').value = 'Configuración';
  conf.getCell('B2').font = { bold: true, size: 16 };
  conf.getCell('B5').value = 'Mes en que empiezas a registrar';
  conf.getCell('C5').value = fechaExcel(x.ajustes?.mes_inicio);
  conf.getCell('C5').numFmt = 'mmm yyyy';
  conf.getCell('B6').value = 'Meses que se promedian para proyectar';
  conf.getCell('C6').value = x.ajustes?.meses_promedio ?? 3;
  conf.getCell('B11').value = 'Categorías de ingresos';
  conf.getCell('D11').value = 'Categorías de gastos';
  conf.getCell('F11').value = 'Tus cuentas';
  conf.getCell('K11').value = 'Tarjetas de crédito';
  conf.getCell('N11').value = 'Dólar por mes';
  const h12 = conf.getRow(12);
  ['', 'Ingreso', '', 'Gasto', '', 'Cuenta', 'Tipo', 'Moneda', 'Saldo al empezar', 'Límite descubierto', 'Tarjeta', 'Día de cierre', 'Se debita de', 'Mes', 'Dólar'].forEach((t, i) => {
    if (t) {
      h12.getCell(i + 1).value = t;
      h12.getCell(i + 1).font = { bold: true };
    }
  });
  // Se incluyen también las archivadas: sus registros las siguen usando (y así el Excel se puede reimportar).
  const vivas = <T extends { archivada?: boolean }>(xs: T[]) => xs;
  vivas(x.categorias.filter((c) => c.tipo === 'ingreso')).sort((a, b) => a.orden - b.orden).forEach((c, i) => (conf.getCell(13 + i, 2).value = c.nombre));
  vivas(x.categorias.filter((c) => c.tipo === 'gasto')).sort((a, b) => a.orden - b.orden).forEach((c, i) => (conf.getCell(13 + i, 4).value = c.nombre));
  vivas(x.cuentas).sort((a, b) => a.orden - b.orden).forEach((c, i) => {
    const row = conf.getRow(13 + i);
    row.getCell(6).value = c.nombre;
    row.getCell(7).value = c.tipo === 'ahorro' ? 'Ahorro' : 'Día a día';
    row.getCell(8).value = c.moneda;
    row.getCell(9).value = c.saldo_inicial;
    row.getCell(10).value = c.limite_descubierto ?? null;
  });
  vivas(x.tarjetas).sort((a, b) => a.orden - b.orden).forEach((t, i) => {
    conf.getCell(13 + i, 11).value = t.nombre;
    conf.getCell(13 + i, 12).value = t.dia_cierre;
    conf.getCell(13 + i, 13).value = nombreCta(t.cuenta_debito_id ?? null) || null;
  });
  [...x.dolar_mensual].sort((a, b) => (a.mes < b.mes ? -1 : 1)).forEach((dm, i) => {
    conf.getCell(13 + i, 14).value = fechaExcel(dm.mes);
    conf.getCell(13 + i, 14).numFmt = 'mmm yyyy';
    conf.getCell(13 + i, 15).value = dm.valor;
  });
  conf.columns.forEach((c) => (c.width = 16));
  conf.getColumn(2).width = 36;
  conf.getColumn(4).width = 24;
  conf.getColumn(6).width = 30;

  // ---------- Movimientos ----------
  const mov = wb.addWorksheet('Movimientos');
  mov.getCell('A1').value = 'Movimientos';
  mov.getCell('A1').font = { bold: true, size: 16 };
  // Columna H (débito automático de cuenta) solo existe en los Excel exportados por la app.
  encabezado(mov, 5, ['Fecha', 'Categoría', 'Descripción', 'Cuenta', 'Monto', 'Tipo', 'Monto en $', 'Débito automático']);
  const nombreDebito = (id: string | null | undefined) => (id ? (r.ctx.debitos.find((d) => d.id === id)?.descripcion ?? null) : null);
  [...x.movimientos].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).forEach((m, i) => {
    const row = mov.getRow(6 + i);
    const cat = r.ctx.categoria.get(m.categoria_id);
    const cta = r.ctx.cuenta.get(m.cuenta_id);
    row.values = [fechaExcel(m.fecha), nombreCat(m.categoria_id), m.descripcion ?? '', nombreCta(m.cuenta_id), m.monto,
      cat?.tipo === 'ingreso' ? 'Ingreso' : 'Gasto', cta?.moneda === 'USD' ? m.monto * r.ctx.dolar(`${m.fecha.slice(0, 7)}-01`) : m.monto,
      nombreDebito(m.debito_id)];
    row.getCell(1).numFmt = fmtFecha;
    row.getCell(7).numFmt = fmtPesos;
  });
  mov.columns.forEach((c, i) => (c.width = [12, 22, 30, 28, 14, 10, 14][i] ?? 12));

  // ---------- Débitos automáticos de cuenta ----------
  const db = wb.addWorksheet('Débitos automáticos');
  db.getCell('A1').value = 'Débitos automáticos de cuenta';
  db.getCell('A1').font = { bold: true, size: 16 };
  encabezado(db, 5, ['Qué es', 'Categoría', 'Cuenta', 'Monto por mes', 'Día de débito', 'Desde', 'Hasta']);
  (x.debitos_cuenta ?? []).forEach((d, i) => {
    const row = db.getRow(6 + i);
    row.values = [d.descripcion, nombreCat(d.categoria_id), nombreCta(d.cuenta_id), d.monto, d.dia, fechaExcel(d.desde), fechaExcel(d.fin)];
    row.getCell(6).numFmt = 'mmm yyyy';
    row.getCell(7).numFmt = 'mmm yyyy';
  });
  db.columns.forEach((c, i) => (c.width = [24, 20, 28, 14, 12, 12, 12][i] ?? 12));

  // ---------- Tarjetas ----------
  const tj = wb.addWorksheet('Tarjetas');
  tj.getCell('A1').value = 'Tarjetas de crédito';
  tj.getCell('A1').font = { bold: true, size: 16 };
  // Columnas N y O (débito automático y último mes) solo existen en los Excel exportados por la app.
  encabezado(tj, 5, ['Fecha de compra', 'Tarjeta', 'Categoría', 'Descripción', 'Moneda', 'Monto total (por mes si es débito)', 'Cuotas', 'Valor de cada cuota', 'Primera cuota', 'Última cuota', 'Cuotas que faltan', 'Te falta pagar', 'Estado', 'Débito automático', 'Último mes (débito)']);
  r.compras.sort((a, b) => (a.compra.fecha < b.compra.fecha ? -1 : 1)).forEach(({ compra: c, info }, i) => {
    const row = tj.getRow(6 + i);
    const estado = info.debito ? (info.estado === 'pagada' ? 'Dado de baja' : 'Débito activo') : info.estado === 'pagada' ? 'Pagada' : 'En curso';
    row.values = [fechaExcel(c.fecha), nombreTj(c.tarjeta_id), nombreCat(c.categoria_id), c.descripcion ?? '', c.moneda, c.monto_total, c.cuotas,
      info.valorCuota, fmtMes(info.primera), info.ultima ? fmtMes(info.ultima) : 'Sin fin', info.faltan, info.teFaltaPagar, estado,
      info.debito ? 'Sí' : null, info.debito && c.fin ? fechaExcel(c.fin) : null];
    row.getCell(15).numFmt = 'mmm yyyy';
    row.getCell(1).numFmt = fmtFecha;
    row.getCell(8).numFmt = fmtPesos;
    row.getCell(12).numFmt = fmtPesos;
  });
  tj.columns.forEach((c) => (c.width = 15));

  // ---------- Traslados ----------
  const tr = wb.addWorksheet('Traslados');
  tr.getCell('A1').value = 'Traslados entre tus cuentas';
  tr.getCell('A1').font = { bold: true, size: 16 };
  encabezado(tr, 5, ['Fecha', 'Desde (cuenta)', 'Hacia (cuenta o tarjeta)', 'Sale', 'Entra (solo si cambia la moneda)', 'Descripción']);
  [...x.traslados].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).forEach((t, i) => {
    const row = tr.getRow(6 + i);
    row.values = [fechaExcel(t.fecha), nombreCta(t.desde_cuenta_id), t.hacia_tarjeta_id ? nombreTj(t.hacia_tarjeta_id) : nombreCta(t.hacia_cuenta_id), t.sale, t.entra ?? null, t.descripcion ?? ''];
    row.getCell(1).numFmt = fmtFecha;
  });
  tr.columns.forEach((c, i) => (c.width = [12, 28, 28, 14, 16, 30][i] ?? 12));

  // ---------- Fijos ----------
  const fj = wb.addWorksheet('Fijos');
  fj.getCell('A1').value = 'Ingresos y gastos fijos';
  fj.getCell('A1').font = { bold: true, size: 16 };
  encabezado(fj, 5, ['Concepto', 'Categoría', 'Moneda', 'Monto', 'Frecuencia', 'Primer mes (opcional)']);
  x.fijos.forEach((f, i) => {
    const row = fj.getRow(6 + i);
    row.values = [f.concepto, nombreCat(f.categoria_id), f.moneda, f.monto, NOMBRE_FRECUENCIA[f.frecuencia], fechaExcel(f.primer_mes)];
    row.getCell(6).numFmt = 'mmm yyyy';
  });
  fj.columns.forEach((c) => (c.width = 18));

  // ---------- Metas ----------
  const mt = wb.addWorksheet('Metas');
  mt.getCell('B1').value = 'Metas de ahorro';
  mt.getCell('B1').font = { bold: true, size: 16 };
  const hm = mt.getRow(4);
  ['Meta', 'Cuenta donde la juntas', 'Moneda', 'Objetivo', 'Fecha límite', 'Ya tienes', 'Avance', 'Te falta', 'Necesitas por mes', 'Juntas por mes', 'Estado'].forEach((t, i) => {
    const c = hm.getCell(i + 2);
    c.value = t;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
  });
  r.metas.slice(0, 5).forEach((m, i) => {
    const row = mt.getRow(5 + i);
    row.getCell(2).value = m.meta.nombre;
    row.getCell(3).value = m.meta.cuenta_id ? nombreCta(m.meta.cuenta_id) : 'Todos tus ahorros';
    row.getCell(4).value = m.meta.moneda;
    row.getCell(5).value = m.meta.objetivo;
    row.getCell(6).value = fechaExcel(m.meta.fecha_limite);
    row.getCell(6).numFmt = fmtFecha;
    row.getCell(7).value = m.yaTenes;
    row.getCell(8).value = m.avance;
    row.getCell(8).numFmt = '0%';
    row.getCell(9).value = m.falta;
    row.getCell(10).value = m.necesitasPorMes;
    row.getCell(11).value = m.juntasPorMes;
    row.getCell(12).value = NOMBRE_ESTADO[m.estado];
  });
  mt.columns.forEach((c) => (c.width = 16));
  mt.getColumn(2).width = 26;
  mt.getColumn(3).width = 26;

  // ---------- Saldos (calculado) ----------
  const sl = wb.addWorksheet('Saldos');
  sl.getCell('B2').value = `Saldos al ${hoy.split('-').reverse().join('/')}`;
  sl.getCell('B2').font = { bold: true, size: 16 };
  encabezado(sl, 4, ['Cuenta', 'Tipo', 'Moneda', 'Saldo al empezar', 'Entró', 'Salió', 'Saldo hoy', 'En pesos', 'En dólares']);
  r.saldos.cuentas.forEach((s, i) => {
    sl.getRow(5 + i).values = [s.cuenta.nombre, s.cuenta.tipo === 'ahorro' ? 'Ahorro' : 'Día a día', s.cuenta.moneda, s.inicial, s.entro, s.salio, s.saldo, s.enPesos, s.enDolares];
  });
  const fin = 5 + r.saldos.cuentas.length + 1;
  sl.getRow(fin).values = ['Total día a día', '', '', '', '', '', '', r.saldos.diaADia.pesos, r.saldos.diaADia.dolares];
  sl.getRow(fin + 1).values = ['Total ahorros', '', '', '', '', '', '', r.saldos.ahorros.pesos, r.saldos.ahorros.dolares];
  sl.getRow(fin + 2).values = ['Total de tu plata', '', '', '', '', '', '', r.saldos.total.pesos, r.saldos.total.dolares];
  sl.columns.forEach((c) => (c.width = 15));
  sl.getColumn(1).width = 30;

  // ---------- Resumen (calculado) ----------
  const rs = wb.addWorksheet('Resumen');
  encabezado(rs, 1, ['Categoría', ...r.resumen.map((m) => fmtMes(m.mes) + (m.enCurso ? ' (en curso)' : ''))]);
  let fila = 2;
  for (const tipo of ['ingreso', 'gasto'] as const) {
    rs.getCell(fila++, 1).value = tipo === 'ingreso' ? 'INGRESOS' : 'GASTOS';
    for (const c of r.ctx.categorias.filter((c) => c.tipo === tipo)) {
      rs.getRow(fila++).values = [c.nombre, ...r.resumen.map((m) => m.porCategoria.get(c.id) ?? 0)];
    }
    rs.getRow(fila++).values = [tipo === 'ingreso' ? 'Total ingresos' : 'Total gastos', ...r.resumen.map((m) => (tipo === 'ingreso' ? m.ingresos : m.gastos))];
  }
  rs.getRow(fila++).values = ['Te sobró', ...r.resumen.map((m) => m.teSobro)];
  rs.getRow(fila++).values = ['Pasaste a ahorro (neto)', ...r.resumen.map((m) => m.ahorroNeto)];
  rs.getRow(fila++).values = ['% ahorrado', ...r.resumen.map((m) => m.pctAhorro)];
  rs.columns.forEach((c) => (c.width = 15));
  rs.getColumn(1).width = 28;

  // ---------- Proyección (calculado) ----------
  const p = r.proyeccion;
  const pj = wb.addWorksheet('Proyección');
  encabezado(pj, 1, ['Categoría', 'Calculado con', ...p.meses.map(fmtMes), 'Total 12 meses']);
  fila = 2;
  for (const [titulo, filas, totales] of [['INGRESOS', p.ingresos, p.totalIngresos], ['GASTOS', p.gastos, p.totalGastos]] as const) {
    pj.getCell(fila++, 1).value = titulo;
    for (const f of filas) pj.getRow(fila++).values = [f.categoria.nombre, NOMBRE_METODO[f.metodo], ...f.valores, f.total];
    pj.getRow(fila++).values = [`Total ${titulo.toLowerCase()}`, '', ...totales, totales.reduce((s, v) => s + v, 0)];
  }
  pj.getRow(fila++).values = ['Te sobraría', '', ...p.teSobraria, p.totales.teSobraria];
  pj.getRow(fila++).values = ['Acumulado', '', ...p.acumulado];
  fila++;
  for (const [id, vals] of p.cuotasPorTarjeta) pj.getRow(fila++).values = [`Cuotas ${nombreTj(id)}`, '', ...vals, vals.reduce((s, v) => s + v, 0)];
  pj.getRow(fila++).values = ['Plata total estimada', '', ...p.plataEstimada];
  pj.columns.forEach((c) => (c.width = 14));
  pj.getColumn(1).width = 28;

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
