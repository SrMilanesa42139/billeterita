// Tipos del dominio. Reflejan las tablas de Supabase (supabase/migrations/0001_init.sql).

/** Fecha ISO 'AAAA-MM-DD'. */
export type Fecha = string;
/** Mes representado por su primer día: 'AAAA-MM-01'. */
export type Mes = string;

export type Moneda = 'ARS' | 'USD';
export type TipoCategoria = 'ingreso' | 'gasto';
export type TipoCuenta = 'dia_a_dia' | 'ahorro';
export type Frecuencia = 'mensual' | 'cada_2' | 'cada_3' | 'cada_6' | 'anual' | 'una_vez';
export type FuenteDolar = 'manual' | 'auto';

/** Columnas comunes a todas las tablas. */
export interface Base {
  id: string;
  user_id?: string | null;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
}

export interface Ajustes extends Base {
  mes_inicio: Mes;
  meses_promedio: number;
  nombre?: string | null;
  /** Actualizar el dólar del mes automáticamente (dolarapi.com). */
  dolar_auto?: boolean;
  /** Tipo de dólar para la actualización automática: 'bolsa' (MEP), 'blue', 'oficial', 'tarjeta'… */
  tipo_dolar?: string;
}

export interface Categoria extends Base {
  nombre: string;
  tipo: TipoCategoria;
  orden: number;
  archivada: boolean;
}

export interface Cuenta extends Base {
  nombre: string;
  tipo: TipoCuenta;
  moneda: Moneda;
  saldo_inicial: number;
  /** Descubierto: null = no tiene; > 0 = límite acordado (en la moneda de la cuenta). */
  limite_descubierto?: number | null;
  orden: number;
  archivada: boolean;
}

export interface Tarjeta extends Base {
  nombre: string;
  dia_cierre: number | null;
  /** Cuenta fija de la que se debita el resumen («Cuota debitada»). */
  cuenta_debito_id?: string | null;
  orden: number;
  archivada: boolean;
}

export interface DolarMensual extends Base {
  mes: Mes;
  valor: number;
  fuente?: FuenteDolar;
}

export interface Movimiento extends Base {
  fecha: Fecha;
  categoria_id: string;
  cuenta_id: string;
  monto: number;
  descripcion?: string | null;
  /** Si es el cobro de un débito automático de cuenta («Debitado»). */
  debito_id?: string | null;
}

/** Débito automático de una cuenta (luz, gas, seguro…): mismo monto todos los meses, se confirma con «Debitado». */
export interface DebitoCuenta extends Base {
  descripcion: string;
  categoria_id: string;
  cuenta_id: string;
  /** Monto por mes, en la moneda de la cuenta. */
  monto: number;
  /** Día del mes en que se debita (1–31; null = sin fecha, no avisa). */
  dia: number | null;
  /** Primer mes que se debita. */
  desde: Mes;
  /** Último mes (null = sigue todos los meses). */
  fin: Mes | null;
}

export interface CompraTarjeta extends Base {
  fecha: Fecha;
  tarjeta_id: string;
  categoria_id: string;
  descripcion?: string | null;
  moneda: Moneda;
  /** Total de la compra; en un débito automático, el monto por mes. */
  monto_total: number;
  cuotas: number;
  /** Se cobra todos los meses el mismo monto, sin fin. */
  debito_automatico?: boolean;
  /** Débito automático: último mes que se cobra (null = sigue). */
  fin?: Mes | null;
}

export interface Traslado extends Base {
  fecha: Fecha;
  desde_cuenta_id: string;
  hacia_cuenta_id: string | null;
  hacia_tarjeta_id: string | null;
  sale: number;
  entra: number | null;
  /** Si es el pago de la cuota de una compra puntual. */
  compra_id?: string | null;
  descripcion?: string | null;
}

export interface Fijo extends Base {
  concepto: string;
  categoria_id: string;
  moneda: Moneda;
  monto: number;
  frecuencia: Frecuencia;
  primer_mes: Mes | null;
}

export interface Meta extends Base {
  nombre: string;
  /** null = todos tus ahorros */
  cuenta_id: string | null;
  moneda: Moneda;
  objetivo: number;
  fecha_limite: Fecha | null;
}

/** Todos los datos crudos del usuario. */
export interface Datos {
  ajustes: Ajustes | null;
  categorias: Categoria[];
  cuentas: Cuenta[];
  tarjetas: Tarjeta[];
  dolar_mensual: DolarMensual[];
  debitos_cuenta: DebitoCuenta[];
  movimientos: Movimiento[];
  compras_tarjeta: CompraTarjeta[];
  traslados: Traslado[];
  fijos: Fijo[];
  metas: Meta[];
}

export type NombreTabla = Exclude<keyof Datos, 'ajustes'> | 'ajustes';

export const TABLAS: NombreTabla[] = [
  'ajustes',
  'categorias',
  'cuentas',
  'tarjetas',
  'dolar_mensual',
  'debitos_cuenta',
  'movimientos',
  'compras_tarjeta',
  'traslados',
  'fijos',
  'metas',
];

export function datosVacios(): Datos {
  return {
    ajustes: null,
    categorias: [],
    cuentas: [],
    tarjetas: [],
    dolar_mensual: [],
    debitos_cuenta: [],
    movimientos: [],
    compras_tarjeta: [],
    traslados: [],
    fijos: [],
    metas: [],
  };
}
