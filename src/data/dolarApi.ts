// Dólar automático: consulta dolarapi.com (gratis, sin clave) y guarda el valor como dólar del mes actual.
// Si el dólar del mes se cargó a mano, no se pisa salvo que se pida «Actualizar ahora».

import { db, guardarMeta, leerMeta } from './db';
import { guardar, nuevoId } from './acciones';
import { mes, hoyLocal } from '../domain/fechas';
import type { DolarMensual } from '../domain/tipos';

export const TIPOS_DOLAR: Record<string, string> = {
  bolsa: 'MEP',
  blue: 'Blue',
  oficial: 'Oficial',
  tarjeta: 'Tarjeta',
  contadoconliqui: 'CCL',
  cripto: 'Cripto',
};

export interface UltimoDolar {
  tipo: string;
  valor: number;
  /** Cuándo lo actualizó la fuente. */
  fecha: string;
  /** Cuándo lo consultamos. */
  consultado: string;
  error?: string | null;
}

const UNA_HORA = 60 * 60 * 1000;

export async function consultarDolar(tipo: string): Promise<{ valor: number; fecha: string }> {
  const r = await fetch(`https://dolarapi.com/v1/dolares/${encodeURIComponent(tipo)}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`dolarapi respondió ${r.status}`);
  const j = (await r.json()) as { venta?: number; compra?: number; fechaActualizacion?: string };
  const valor = Number(j.venta ?? j.compra);
  if (!(valor > 0)) throw new Error('Respuesta sin valor');
  return { valor: Math.round(valor * 100) / 100, fecha: j.fechaActualizacion ?? new Date().toISOString() };
}

/**
 * Actualiza el dólar del mes actual.
 * - forzar=false: solo si pasó más de 1 hora desde la última consulta y el mes no tiene un valor manual.
 * - forzar=true: consulta siempre y pisa el valor del mes.
 */
export async function actualizarDolar(tipo = 'bolsa', forzar = false): Promise<UltimoDolar | null> {
  const ultimo = await leerMeta<UltimoDolar>('dolar');
  if (!forzar && ultimo && ultimo.tipo === tipo && !ultimo.error && Date.now() - Date.parse(ultimo.consultado) < UNA_HORA) {
    return ultimo;
  }
  if (!navigator.onLine) return ultimo ?? null;
  try {
    const { valor, fecha } = await consultarDolar(tipo);
    const nuevo: UltimoDolar = { tipo, valor, fecha, consultado: new Date().toISOString(), error: null };
    await guardarMeta('dolar', nuevo);
    const m = mes(hoyLocal());
    const existente = (await db.dolar_mensual.where('mes').equals(m).toArray()).find((d) => !d.deleted_at);
    if (!existente) {
      await guardar<DolarMensual>('dolar_mensual', { id: nuevoId(), mes: m, valor, fuente: 'auto' });
    } else if ((existente.fuente !== 'manual' || forzar) && (existente.valor !== valor || existente.fuente !== 'auto')) {
      await guardar<DolarMensual>('dolar_mensual', { ...existente, valor, fuente: 'auto' });
    }
    return nuevo;
  } catch (e) {
    const err: UltimoDolar = {
      ...(ultimo ?? { tipo, valor: 0, fecha: '', consultado: new Date().toISOString() }),
      error: e instanceof Error ? e.message : String(e),
    };
    await guardarMeta('dolar', err);
    return err;
  }
}

/** «hace 2 h», «hace 5 min», «recién». */
export function haceCuanto(iso: string | null | undefined, ahora = Date.now()): string {
  if (!iso) return '';
  const min = Math.max(0, Math.round((ahora - Date.parse(iso)) / 60000));
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}
