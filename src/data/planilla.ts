// Convierte la planilla «Control_Gastos_Personales.xlsx» en Datos de la app.
// Se usa desde la app (Más → Respaldo → Importar planilla) y desde scripts/excel-a-json.ts.
// Ojo: este archivo también lo ejecuta Node directamente, por eso solo importa tipos.

import type ExcelJS from 'exceljs';
import type {
  Categoria, CompraTarjeta, Cuenta, Datos, DebitoCuenta, DolarMensual, Fijo, Frecuencia, Meta, Movimiento, Tarjeta, Traslado,
} from '../domain/tipos.ts';

export interface ResultadoPlanilla {
  datos: Datos;
  avisos: string[];
}

type Celda = ExcelJS.CellValue;

function valor(v: Celda): unknown {
  if (v == null) return null;
  if (v instanceof Date) return v;
  if (typeof v === 'object') {
    if ('result' in v) return valor((v as ExcelJS.CellFormulaValue).result as Celda);
    if ('formula' in v || 'sharedFormula' in v) return null;
    if ('richText' in v) return (v as ExcelJS.CellRichTextValue).richText.map((t) => t.text).join('');
    if ('text' in v) return (v as ExcelJS.CellHyperlinkValue).text;
    if ('error' in v) return null;
  }
  return v;
}

const texto = (v: Celda): string => {
  const x = valor(v);
  return x == null ? '' : String(x).trim();
};

const numero = (v: Celda): number | null => {
  const x = valor(v);
  if (typeof x === 'number' && Number.isFinite(x)) return Math.round(x * 100) / 100;
  if (typeof x === 'string' && x.trim()) {
    const n = Number(x.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  }
  return null;
};

const fecha = (v: Celda): string | null => {
  const x = valor(v);
  if (x instanceof Date && !Number.isNaN(x.getTime())) {
    const iso = x.toISOString().slice(0, 10);
    return iso < '1901-01-01' ? null : iso;
  }
  if (typeof x === 'number' && x > 0) {
    // Serial de Excel (1900).
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(x) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  if (typeof x === 'string') {
    const m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (/^\d{4}-\d{2}-\d{2}/.test(x)) return x.slice(0, 10);
  }
  return null;
};

const mesDe = (f: string) => `${f.slice(0, 7)}-01`;
const moneda = (v: Celda): 'ARS' | 'USD' => (/usd|u\$s|d[oó]lar/i.test(texto(v)) ? 'USD' : 'ARS');
const clave = (s: string) => s.toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();

function frecuencia(v: Celda): Frecuencia {
  const t = clave(texto(v));
  if (t.includes('2')) return 'cada_2';
  if (t.includes('3')) return 'cada_3';
  if (t.includes('6')) return 'cada_6';
  if (t.includes('anual') || t.includes('año')) return 'anual';
  if (t.includes('una') || t.includes('única') || t.includes('unica')) return 'una_vez';
  return 'mensual';
}

const uuid = () => crypto.randomUUID();

export function planillaADatos(wb: ExcelJS.Workbook): ResultadoPlanilla {
  const avisos: string[] = [];
  const hoja = (nombre: string) => {
    const ws = wb.worksheets.find((w) => clave(w.name) === clave(nombre));
    if (!ws) avisos.push(`No encontré la hoja «${nombre}».`);
    return ws;
  };

  const datos: Datos = {
    ajustes: null, categorias: [], cuentas: [], tarjetas: [], dolar_mensual: [], debitos_cuenta: [],
    movimientos: [], compras_tarjeta: [], traslados: [], fijos: [], metas: [],
  };
  const catPorNombre = new Map<string, Categoria>();
  const ctaPorNombre = new Map<string, Cuenta>();
  const tarjPorNombre = new Map<string, Tarjeta>();
  // Columna M: cuenta de la que se debita cada tarjeta (solo en los Excel exportados por la app).
  const debitoDe: [Tarjeta, string][] = [];

  // ---------- Configuración ----------
  const conf = hoja('Configuración');
  if (conf) {
    const inicio = fecha(conf.getCell('C5').value);
    const prom = numero(conf.getCell('C6').value);
    datos.ajustes = {
      id: uuid(),
      mes_inicio: inicio ? mesDe(inicio) : `${new Date().toISOString().slice(0, 7)}-01`,
      meses_promedio: Math.min(12, Math.max(1, Math.round(prom ?? 3))),
      dolar_auto: true,
      tipo_dolar: 'bolsa',
    };
    for (let r = 13; r <= Math.max(conf.rowCount, 60); r++) {
      const row = conf.getRow(r);
      const ing = texto(row.getCell('B').value);
      if (ing && r <= 22 && !catPorNombre.has(clave(ing))) {
        const c: Categoria = { id: uuid(), nombre: ing, tipo: 'ingreso', orden: datos.categorias.length, archivada: false };
        datos.categorias.push(c);
        catPorNombre.set(clave(ing), c);
      }
      const gas = texto(row.getCell('D').value);
      if (gas && r <= 42 && !catPorNombre.has(clave(gas))) {
        const c: Categoria = { id: uuid(), nombre: gas, tipo: 'gasto', orden: datos.categorias.length, archivada: false };
        datos.categorias.push(c);
        catPorNombre.set(clave(gas), c);
      }
      const cta = texto(row.getCell('F').value);
      if (cta && r <= 25 && !ctaPorNombre.has(clave(cta))) {
        const c: Cuenta = {
          id: uuid(),
          nombre: cta.replace(/\s+/g, ' '),
          tipo: /ahorro/i.test(texto(row.getCell('G').value)) ? 'ahorro' : 'dia_a_dia',
          moneda: moneda(row.getCell('H').value),
          saldo_inicial: numero(row.getCell('I').value) ?? 0,
          // Columna J: límite de descubierto (solo en los Excel exportados por la app).
          limite_descubierto: (numero(row.getCell('J').value) ?? 0) > 0 ? numero(row.getCell('J').value) : null,
          orden: datos.cuentas.length,
          archivada: false,
        };
        datos.cuentas.push(c);
        ctaPorNombre.set(clave(cta), c);
      }
      const tj = texto(row.getCell('K').value);
      const cierre = numero(row.getCell('L').value);
      if (tj && r <= 18 && !tarjPorNombre.has(clave(tj))) {
        const t: Tarjeta = { id: uuid(), nombre: tj, dia_cierre: cierre ? Math.round(cierre) : null, orden: datos.tarjetas.length, archivada: false };
        datos.tarjetas.push(t);
        tarjPorNombre.set(clave(tj), t);
        const deb = texto(row.getCell('M').value);
        if (deb) debitoDe.push([t, deb]);
      }
      const mesDolar = fecha(row.getCell('N').value);
      const dolar = numero(row.getCell('O').value);
      if (mesDolar && dolar && dolar > 0) {
        const d: DolarMensual = { id: uuid(), mes: mesDe(mesDolar), valor: dolar, fuente: 'manual' };
        datos.dolar_mensual.push(d);
      }
    }
  }

  for (const [t, nombre] of debitoDe) t.cuenta_debito_id = ctaPorNombre.get(clave(nombre).replace(/\s+/g, ' '))?.id ?? null;

  const cat = (nombre: string, fila: string): Categoria | undefined => {
    const c = catPorNombre.get(clave(nombre));
    if (!c && nombre) avisos.push(`${fila}: categoría desconocida «${nombre}».`);
    return c;
  };
  const cta = (nombre: string, fila: string): Cuenta | undefined => {
    const c = ctaPorNombre.get(clave(nombre).replace(/\s+/g, ' '));
    if (!c && nombre) avisos.push(`${fila}: cuenta desconocida «${nombre}».`);
    return c;
  };

  // ---------- Débitos automáticos de cuenta (hoja opcional, solo en los Excel exportados por la app) ----------
  const debPorNombre = new Map<string, DebitoCuenta>();
  wb.worksheets.find((w) => clave(w.name) === clave('Débitos automáticos'))?.eachRow((row, r) => {
    if (r < 6) return;
    const descripcion = texto(row.getCell('A').value);
    const monto = numero(row.getCell('D').value);
    if (!descripcion && !monto) return;
    const fila = `Débitos automáticos fila ${r}`;
    const c = cat(texto(row.getCell('B').value), fila);
    const k = cta(texto(row.getCell('C').value), fila);
    const desde = fecha(row.getCell('F').value);
    if (!descripcion || !monto || monto <= 0 || !c || !k || !desde) return;
    const dia = numero(row.getCell('E').value);
    const fin = fecha(row.getCell('G').value);
    const d: DebitoCuenta = {
      id: uuid(), descripcion, categoria_id: c.id, cuenta_id: k.id, monto,
      dia: dia && dia >= 1 && dia <= 31 ? Math.round(dia) : null,
      desde: mesDe(desde), fin: fin ? mesDe(fin) : null,
    };
    datos.debitos_cuenta.push(d);
    debPorNombre.set(clave(descripcion), d);
  });

  // ---------- Movimientos (A:E desde la fila 6) ----------
  const mov = hoja('Movimientos');
  mov?.eachRow((row, r) => {
    if (r < 6) return;
    const f = fecha(row.getCell('A').value);
    const monto = numero(row.getCell('E').value);
    const nCat = texto(row.getCell('B').value);
    const nCta = texto(row.getCell('D').value);
    if (!f && !monto && !nCat && !nCta) return;
    const fila = `Movimientos fila ${r}`;
    const c = cat(nCat, fila);
    const k = cta(nCta, fila);
    if (!f || !monto || monto <= 0 || !c || !k) {
      if (!f || !monto) avisos.push(`${fila}: falta la fecha o el monto.`);
      return;
    }
    const m: Movimiento = {
      id: uuid(), fecha: f, categoria_id: c.id, cuenta_id: k.id, monto,
      descripcion: texto(row.getCell('C').value) || null,
    };
    const deb = debPorNombre.get(clave(texto(row.getCell('H').value)));
    if (deb) m.debito_id = deb.id;
    datos.movimientos.push(m);
  });

  // ---------- Tarjetas (A:G) ----------
  const tj = hoja('Tarjetas');
  tj?.eachRow((row, r) => {
    if (r < 6) return;
    const f = fecha(row.getCell('A').value);
    const monto = numero(row.getCell('F').value);
    const nTarj = texto(row.getCell('B').value);
    if (!f && !monto && !nTarj) return;
    const fila = `Tarjetas fila ${r}`;
    const t = tarjPorNombre.get(clave(nTarj));
    const c = cat(texto(row.getCell('C').value), fila);
    if (!t) avisos.push(`${fila}: tarjeta desconocida «${nTarj}».`);
    if (!f || !monto || monto <= 0 || !t || !c) return;
    if (c.tipo !== 'gasto') {
      avisos.push(`${fila}: la categoría «${c.nombre}» no es de gasto.`);
      return;
    }
    const cuotas = Math.min(72, Math.max(1, Math.round(numero(row.getCell('G').value) ?? 1)));
    // Columnas N/O: débito automático y último mes (solo en los Excel exportados por la app;
    // en la planilla original la columna N es una fórmula con el día de cierre).
    const debito = /^s[ií]$/i.test(texto(row.getCell('N').value));
    const fin = debito ? fecha(row.getCell('O').value) : null;
    const compra: CompraTarjeta = {
      id: uuid(), fecha: f, tarjeta_id: t.id, categoria_id: c.id,
      descripcion: texto(row.getCell('D').value) || null,
      moneda: moneda(row.getCell('E').value), monto_total: monto,
      cuotas: debito ? 1 : cuotas,
      ...(debito ? { debito_automatico: true, fin: fin ? mesDe(fin) : null } : {}),
    };
    datos.compras_tarjeta.push(compra);
  });

  // ---------- Traslados (A:F) ----------
  const tr = hoja('Traslados');
  tr?.eachRow((row, r) => {
    if (r < 6) return;
    const f = fecha(row.getCell('A').value);
    const sale = numero(row.getCell('D').value);
    const nDesde = texto(row.getCell('B').value);
    const nHacia = texto(row.getCell('C').value);
    if (!f && !sale && !nDesde && !nHacia) return;
    const fila = `Traslados fila ${r}`;
    const desde = cta(nDesde, fila);
    const haciaTarj = tarjPorNombre.get(clave(nHacia));
    const haciaCta = haciaTarj ? undefined : cta(nHacia, fila);
    if (!f || !sale || sale <= 0 || !desde || (!haciaTarj && !haciaCta)) return;
    if (haciaCta?.id === desde.id) {
      avisos.push(`${fila}: «Desde» y «Hacia» son la misma cuenta.`);
      return;
    }
    const entra = numero(row.getCell('E').value);
    const t: Traslado = {
      id: uuid(), fecha: f, desde_cuenta_id: desde.id,
      hacia_cuenta_id: haciaCta?.id ?? null, hacia_tarjeta_id: haciaTarj?.id ?? null,
      sale, entra: entra && entra > 0 ? entra : null,
      descripcion: texto(row.getCell('F').value) || null,
    };
    datos.traslados.push(t);
  });

  // ---------- Fijos (A:F desde la fila 6) ----------
  const fj = hoja('Fijos');
  fj?.eachRow((row, r) => {
    if (r < 6) return;
    const concepto = texto(row.getCell('A').value);
    const monto = numero(row.getCell('D').value);
    const nCat = texto(row.getCell('B').value);
    if (!concepto && !monto && !nCat) return;
    const fila = `Fijos fila ${r}`;
    const c = cat(nCat, fila);
    if (!monto || monto <= 0 || !c) return;
    const pm = fecha(row.getCell('F').value);
    const f: Fijo = {
      id: uuid(), concepto: concepto || c.nombre, categoria_id: c.id,
      moneda: moneda(row.getCell('C').value), monto,
      frecuencia: frecuencia(row.getCell('E').value), primer_mes: pm ? mesDe(pm) : null,
    };
    datos.fijos.push(f);
  });

  // ---------- Metas (B:F filas 5–9) ----------
  const mt = hoja('Metas');
  if (mt) {
    for (let r = 5; r <= 9; r++) {
      const row = mt.getRow(r);
      const nombre = texto(row.getCell('B').value);
      const objetivo = numero(row.getCell('E').value);
      if (!nombre || !objetivo) continue;
      const nCta = texto(row.getCell('C').value);
      const todos = !nCta || /todos tus ahorros/i.test(nCta);
      const k = todos ? undefined : cta(nCta, `Metas fila ${r}`);
      const m: Meta = {
        id: uuid(), nombre, cuenta_id: k?.id ?? null,
        moneda: moneda(row.getCell('D').value), objetivo,
        fecha_limite: fecha(row.getCell('F').value),
      };
      datos.metas.push(m);
    }
  }

  return { datos, avisos };
}
