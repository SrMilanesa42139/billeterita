// Convierte una planilla de Excel en JSON con los datos de la app.
// Uso: npm run excel-a-json -- [planilla.xlsx] [salida.json]
// Por defecto: Control_Gastos_Personales_EJEMPLO.xlsx → tests/fixtures/demo.json
import ExcelJS from 'exceljs';
import { writeFileSync } from 'node:fs';
import { planillaADatos } from '../src/data/planilla.ts';

const entrada = process.argv[2] ?? 'Control_Gastos_Personales_EJEMPLO.xlsx';
const salida = process.argv[3] ?? 'tests/fixtures/demo.json';

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(entrada);
const { datos, avisos } = planillaADatos(wb);
writeFileSync(salida, JSON.stringify(datos, null, 2) + '\n');
console.log(`Listo: ${salida}`);
console.log(
  `${datos.categorias.length} categorías · ${datos.cuentas.length} cuentas · ${datos.tarjetas.length} tarjetas · ` +
    `${datos.dolar_mensual.length} dólares · ${datos.movimientos.length} movimientos · ${datos.compras_tarjeta.length} compras · ` +
    `${datos.traslados.length} traslados · ${datos.fijos.length} fijos · ${datos.metas.length} metas`,
);
for (const a of avisos) console.warn('Aviso:', a);
