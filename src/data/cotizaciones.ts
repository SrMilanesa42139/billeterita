// Todas las cotizaciones de dolarapi.com: los tipos de dólar (/v1/dolares) y otras monedas (/v1/cotizaciones).
// Se guardan en la copia local (no se sincronizan) para verlas también sin conexión.

import { guardarMeta, leerMeta } from './db';
import type { Cotizacion } from '../domain/conversor';

export interface Cotizaciones {
  lista: Cotizacion[];
  /** Cuándo las consultamos. */
  consultado: string;
  error?: string | null;
}

const NOMBRES_DOLAR: Record<string, string> = {
  oficial: 'Dólar Oficial',
  blue: 'Dólar Blue',
  bolsa: 'Dólar MEP',
  contadoconliqui: 'Dólar CCL',
  mayorista: 'Dólar Mayorista',
  cripto: 'Dólar Cripto',
  tarjeta: 'Dólar Tarjeta',
};

const NOMBRES_MONEDA: Record<string, string> = {
  EUR: 'Euro',
  BRL: 'Real',
  CLP: 'Peso chileno',
  UYU: 'Peso uruguayo',
};

interface Crudo {
  moneda: string;
  casa: string;
  nombre: string;
  compra: number | null;
  venta: number | null;
  fechaActualizacion: string;
}

const num = (v: unknown) => (typeof v === 'number' && v > 0 ? v : null);

async function bajar(ruta: string): Promise<Crudo[]> {
  const r = await fetch(`https://dolarapi.com/v1/${ruta}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`dolarapi respondió ${r.status}`);
  const j = await r.json();
  if (!Array.isArray(j)) throw new Error('Respuesta inesperada de dolarapi');
  return j as Crudo[];
}

export async function consultarCotizaciones(): Promise<Cotizacion[]> {
  const [dolares, otras] = await Promise.all([bajar('dolares'), bajar('cotizaciones')]);
  const lista: Cotizacion[] = dolares.map((d) => ({
    id: `USD-${d.casa}`,
    moneda: 'USD',
    casa: d.casa,
    nombre: NOMBRES_DOLAR[d.casa] ?? `Dólar ${d.nombre}`,
    compra: num(d.compra),
    venta: num(d.venta),
    fecha: d.fechaActualizacion,
  }));
  for (const o of otras) {
    if (o.moneda === 'USD') continue; // ya está como Dólar Oficial
    lista.push({
      id: `${o.moneda}-${o.casa}`,
      moneda: o.moneda,
      casa: o.casa,
      nombre: NOMBRES_MONEDA[o.moneda] ?? o.nombre,
      compra: num(o.compra),
      venta: num(o.venta),
      fecha: o.fechaActualizacion,
    });
  }
  return lista;
}

const QUINCE_MIN = 15 * 60 * 1000;

/** Trae las cotizaciones (como mucho cada 15 minutos, salvo `forzar`). Si falla, devuelve las guardadas con el error. */
export async function actualizarCotizaciones(forzar = false): Promise<Cotizaciones | null> {
  const guardadas = await leerMeta<Cotizaciones>('cotizaciones');
  if (!forzar && guardadas && !guardadas.error && Date.now() - Date.parse(guardadas.consultado) < QUINCE_MIN) return guardadas;
  if (!navigator.onLine) return guardadas ?? null;
  try {
    const nuevas: Cotizaciones = { lista: await consultarCotizaciones(), consultado: new Date().toISOString(), error: null };
    await guardarMeta('cotizaciones', nuevas);
    return nuevas;
  } catch (e) {
    const conError: Cotizaciones = { lista: guardadas?.lista ?? [], consultado: guardadas?.consultado ?? new Date().toISOString(), error: e instanceof Error ? e.message : String(e) };
    await guardarMeta('cotizaciones', conError);
    return conError;
  }
}
