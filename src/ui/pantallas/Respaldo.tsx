import { useRef, useState } from 'react';
import { FileJson, FileSpreadsheet, Upload } from 'lucide-react';
import { useApp, useAvisar } from '../estado';
import { Aviso, Boton, Confirmar, Pantalla, Tarjeta } from '../componentes';
import { bajarArchivo, crearExcel, crearRespaldoJSON, leerRespaldoJSON } from '../../data/respaldo';
import { reemplazarTodo } from '../../data/acciones';
import type { Datos } from '../../domain/tipos';

export function Respaldo() {
  const { datos, hoy } = useApp();
  const avisar = useAvisar();
  const archivo = useRef<HTMLInputElement>(null);
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<{ datos: Datos; avisos: string[]; nombre: string } | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function exportarExcel() {
    setTrabajando('excel');
    try {
      const buf = await crearExcel(datos, hoy);
      await bajarArchivo(`Billeterita_${hoy}.xlsx`, buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setTrabajando(null);
  }

  async function exportarJSON() {
    await bajarArchivo(`Billeterita_${hoy}.json`, JSON.stringify(crearRespaldoJSON(datos), null, 2), 'application/json');
  }

  async function elegido(f: File) {
    setError(null);
    setAvisos([]);
    setTrabajando('importar');
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const [{ default: ExcelJS }, { planillaADatos }] = await Promise.all([import('exceljs'), import('../../data/planilla')]);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(await f.arrayBuffer());
        const r = planillaADatos(wb);
        setPendiente({ ...r, nombre: f.name });
      } else {
        setPendiente({ datos: leerRespaldoJSON(await f.text()), avisos: [], nombre: f.name });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pude leer el archivo.');
    }
    setTrabajando(null);
    if (archivo.current) archivo.current.value = '';
  }

  async function confirmarImportacion() {
    if (!pendiente) return;
    setTrabajando('importar');
    await reemplazarTodo(pendiente.datos);
    setAvisos(pendiente.avisos);
    setPendiente(null);
    setTrabajando(null);
    avisar({ texto: 'Datos importados' });
  }

  const d = pendiente?.datos;
  return (
    <Pantalla titulo="Respaldo">
      <div className="flex flex-col gap-[14px]">
        <Tarjeta titulo="Exportar">
          <p className="mb-3 text-[14px] text-texto2">Bajate una copia cada tanto. El Excel tiene las mismas hojas que tu planilla (y se puede volver a importar); el JSON es una copia exacta.</p>
          <div className="flex flex-col gap-2">
            <Boton onClick={exportarExcel} disabled={!!trabajando} className="flex h-[52px] items-center justify-center gap-2">
              <FileSpreadsheet size={19} aria-hidden /> {trabajando === 'excel' ? 'Generando…' : 'Exportar a Excel'}
            </Boton>
            <Boton variante="secundario" onClick={exportarJSON} className="flex h-[52px] items-center justify-center gap-2">
              <FileJson size={19} aria-hidden /> Exportar a JSON
            </Boton>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Importar">
          <p className="mb-3 text-[14px] text-texto2">Podés importar un respaldo JSON de Billeterita o tu planilla «Control_Gastos_Personales.xlsx». Reemplaza todos los datos actuales.</p>
          <Boton variante="secundario" onClick={() => archivo.current?.click()} disabled={!!trabajando} className="flex h-[52px] w-full items-center justify-center gap-2">
            <Upload size={19} aria-hidden /> {trabajando === 'importar' ? 'Leyendo…' : 'Elegir archivo (.json o .xlsx)'}
          </Boton>
          <input ref={archivo} type="file" accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => e.target.files?.[0] && void elegido(e.target.files[0])} />
          {error && (
            <Aviso tono="gasto" className="mt-3">
              {error}
            </Aviso>
          )}
          {avisos.length > 0 && (
            <Aviso tono="aviso" className="mt-3">
              <p className="font-bold">Se importó, pero revisá estas filas (no se cargaron):</p>
              <ul className="mt-1 list-disc pl-4">
                {avisos.slice(0, 30).map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </Aviso>
          )}
        </Tarjeta>
      </div>
      <Confirmar
        abierta={!!pendiente}
        titulo="¿Reemplazar todos tus datos?"
        texto={
          d
            ? `«${pendiente!.nombre}» trae ${d.cuentas.length} cuentas, ${d.movimientos.length} movimientos, ${d.compras_tarjeta.length} compras con tarjeta, ${d.traslados.length} traslados, ${d.fijos.length} fijos y ${d.metas.length} metas${pendiente!.avisos.length ? ` (${pendiente!.avisos.length} filas con avisos)` : ''}. Lo que tenés ahora se va a borrar.`
            : undefined
        }
        si="Sí, reemplazar"
        onSi={() => void confirmarImportacion()}
        onNo={() => setPendiente(null)}
      />
    </Pantalla>
  );
}
