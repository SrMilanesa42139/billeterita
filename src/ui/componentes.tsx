// Componentes base del sistema visual (maqueta, página 3).

import { useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { formatearMientrasEscribe, leerMonto, montoATexto } from '../domain/dinero';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------- Estructura ----------

export function Tarjeta({ children, className, as: Tag = 'section', titulo, accion, ...resto }: {
  children: ReactNode; className?: string; as?: 'section' | 'div'; titulo?: ReactNode; accion?: ReactNode;
} & { 'aria-label'?: string }) {
  return (
    <Tag className={cx('rounded-[20px] bg-superficie p-[18px] shadow-tarjeta', className)} {...resto}>
      {(titulo || accion) && (
        <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
          {titulo && <h2 className="text-[17px] font-bold">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function Pantalla({ titulo, children, volver = true, accion, ancho = 'normal' }: {
  titulo: string; children: ReactNode; volver?: boolean | (() => void); accion?: ReactNode; ancho?: 'normal' | 'ancho';
}) {
  const navigate = useNavigate();
  return (
    <div className={cx('mx-auto w-full px-4 pb-[calc(120px+env(safe-area-inset-bottom))] pt-safe', ancho === 'ancho' ? 'max-w-6xl' : 'max-w-3xl')}>
      <header className="sticky top-0 z-20 -mx-4 mb-3 flex min-h-[60px] items-center gap-2 bg-fondo/90 px-4 pt-safe backdrop-blur">
        {volver && (
          <BotonIcono etiqueta="Volver" onClick={() => (typeof volver === 'function' ? volver() : navigate(-1))}>
            <ChevronLeft size={22} aria-hidden />
          </BotonIcono>
        )}
        <h1 className={cx('flex-1 truncate text-[17px] font-bold', volver ? 'text-center' : 'text-[24px] font-extrabold')}>{titulo}</h1>
        {accion ?? (volver ? <span className="w-11" aria-hidden /> : null)}
      </header>
      {children}
    </div>
  );
}

export function BotonIcono({ etiqueta, children, className, ...p }: { etiqueta: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} className={cx('grid size-11 shrink-0 place-items-center rounded-full bg-segmento text-texto active:opacity-70', className)} {...p}>
      {children}
    </button>
  );
}

export function Boton({ variante = 'primario', className, children, ...p }: { variante?: 'primario' | 'secundario' | 'peligro' | 'texto' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        'min-h-11 rounded-[16px] px-4 font-bold transition active:scale-[0.99] disabled:opacity-50',
        variante === 'primario' && 'bg-primario text-white hover:bg-primario-osc',
        variante === 'secundario' && 'border border-borde-campo bg-campo text-texto',
        variante === 'peligro' && 'border border-gasto/30 bg-gasto-suave text-gasto',
        variante === 'texto' && 'text-primario',
        className,
      )}
      {...p}
    >
      {children}
    </button>
  );
}

/** Botón principal al pie de la pantalla (alto 54). */
export function BotonPie({ children, ...p }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-fondo via-fondo to-transparent px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-6">
      <div className="mx-auto max-w-xl">
        <button type="submit" className="h-[54px] w-full rounded-[16px] bg-primario text-[17px] font-bold text-white shadow-mas hover:bg-primario-osc active:scale-[0.99] disabled:opacity-50" {...p}>
          {children}
        </button>
      </div>
    </div>
  );
}

export function Link_({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 text-[14px] font-semibold text-primario">
      {children}
    </button>
  );
}

// ---------- Elementos ----------

export function Chip({ activo, children, onClick, className, tono }: {
  activo?: boolean; children: ReactNode; onClick?: () => void; className?: string; tono?: 'ingreso';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={cx(
        'min-h-10 rounded-full border px-4 text-[14px] font-semibold whitespace-nowrap transition',
        activo ? (tono === 'ingreso' ? 'border-ingreso bg-ingreso text-white' : 'border-primario bg-primario text-white') : 'border-borde-campo bg-campo text-texto',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Etiqueta({ tono = 'neutro', children, className }: { tono?: 'ingreso' | 'gasto' | 'aviso' | 'info' | 'neutro' | 'traslado'; children: ReactNode; className?: string }) {
  const t = {
    ingreso: 'bg-ingreso-chip text-ingreso',
    gasto: 'bg-gasto-suave text-gasto',
    aviso: 'bg-aviso-suave text-aviso',
    info: 'bg-info-suave text-info',
    traslado: 'bg-traslado-suave text-traslado',
    neutro: 'bg-segmento text-texto2',
  }[tono];
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap', t, className)}>{children}</span>;
}

export function IconoCirculo({ tono, children, size = 40 }: { tono: 'ingreso' | 'gasto' | 'aviso' | 'info' | 'traslado'; children: ReactNode; size?: number }) {
  const t = {
    ingreso: 'bg-ingreso-suave text-ingreso',
    gasto: 'bg-gasto-suave text-gasto',
    aviso: 'bg-aviso-suave text-aviso',
    info: 'bg-info-suave text-primario',
    traslado: 'bg-traslado-suave text-traslado',
  }[tono];
  return (
    <span aria-hidden className={cx('grid shrink-0 place-items-center rounded-full', t)} style={{ width: size, height: size }}>
      {children}
    </span>
  );
}

export function Barra({ valor, tono = 'primario', etiqueta }: { valor: number; tono?: 'primario' | 'gasto' | 'ingreso' | 'aviso'; etiqueta?: string }) {
  const color = { primario: 'bg-primario', gasto: 'bg-gasto', ingreso: 'bg-ingreso', aviso: 'bg-aviso' }[tono];
  const pct = Math.max(0, Math.min(1, valor)) * 100;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-segmento" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={etiqueta}>
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Fila({ icono, titulo, sub, derecha, derechaSub, onClick, className }: {
  icono?: ReactNode; titulo: ReactNode; sub?: ReactNode; derecha?: ReactNode; derechaSub?: ReactNode; onClick?: () => void; className?: string;
}) {
  const contenido = (
    <>
      {icono}
      <div className="min-w-0 flex-1 text-left">
        <div className="truncate text-[15px] font-semibold">{titulo}</div>
        {sub && <div className="truncate text-[12.5px] font-medium text-texto2">{sub}</div>}
      </div>
      {(derecha || derechaSub) && (
        <div className="shrink-0 text-right">
          {derecha && <div className="text-[15px] font-bold tabular">{derecha}</div>}
          {derechaSub && <div className="text-[12px] font-medium text-texto2">{derechaSub}</div>}
        </div>
      )}
      {onClick && <ChevronRight size={18} className="shrink-0 text-texto2" aria-hidden />}
    </>
  );
  const cls = cx('flex min-h-12 w-full items-center gap-3 py-2', className);
  return onClick ? (
    <button type="button" onClick={onClick} className={cx(cls, 'active:opacity-70')}>
      {contenido}
    </button>
  ) : (
    <div className={cls}>{contenido}</div>
  );
}

export function Segmentado<T extends string>({ opciones, valor, onChange, etiqueta }: {
  opciones: { valor: T; texto: string; color?: string }[]; valor: T; onChange: (v: T) => void; etiqueta: string;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex rounded-[12px] bg-segmento p-1">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => onChange(o.valor)}
          className={cx('min-h-10 flex-1 rounded-[9px] text-[15px] font-bold transition', valor === o.valor ? cx('bg-superficie shadow-segmento dark:bg-borde-campo', o.color ?? 'text-texto') : 'text-texto2')}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

export function Vacio({ icono, titulo, texto, children }: { icono?: ReactNode; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      {icono && <div className="mb-1 text-texto2">{icono}</div>}
      <p className="text-[16px] font-bold">{titulo}</p>
      {texto && <p className="max-w-sm text-[14px] text-texto2">{texto}</p>}
      {children}
    </div>
  );
}

export function Aviso({ tono = 'info', icono, children, className }: { tono?: 'info' | 'aviso' | 'gasto' | 'ingreso'; icono?: ReactNode; children: ReactNode; className?: string }) {
  const t = { info: 'bg-info-suave text-info', aviso: 'bg-aviso-suave text-aviso', gasto: 'bg-gasto-suave text-gasto', ingreso: 'bg-ingreso-suave text-ingreso' }[tono];
  return (
    <div className={cx('flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[13.5px] font-medium', t, className)}>
      {icono && <span className="mt-0.5 shrink-0" aria-hidden>{icono}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// ---------- Formularios ----------

export function Campo({ etiqueta, children, ayuda, error, className }: { etiqueta: string; children: (id: string) => ReactNode; ayuda?: ReactNode; error?: string; className?: string }) {
  const id = useId();
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-texto2">
        {etiqueta}
      </label>
      {children(id)}
      {ayuda && <div className="text-[12.5px] font-medium text-texto2">{ayuda}</div>}
      {error && <div className="text-[12.5px] font-semibold text-gasto">{error}</div>}
    </div>
  );
}

const claseInput = 'h-[50px] w-full rounded-[14px] border border-borde-campo bg-campo px-3.5 text-[16px] font-medium text-texto placeholder:text-texto2/70 focus:border-primario focus:outline-none';

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(claseInput, className)} {...p} />;
}

export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(claseInput, 'appearance-none bg-[length:18px] bg-[right_12px_center] bg-no-repeat pr-10', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235B6478' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...p}>
      {children}
    </select>
  );
}

/** Input de monto con formato es-AR mientras se escribe. */
export function InputMonto({ valor, onCambio, decimales = 2, className, autoAncho, permitirNegativo, style, ...p }: {
  valor: number | null; onCambio: (n: number | null) => void; decimales?: number; autoAncho?: boolean;
  /** Acepta un «-» adelante (por ejemplo, un saldo inicial en descubierto). */
  permitirNegativo?: boolean;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [texto, setTexto] = useState(() => montoATexto(valor));
  const ultimo = useRef(valor);
  useEffect(() => {
    if (valor !== ultimo.current) {
      ultimo.current = valor;
      setTexto(montoATexto(valor));
    }
  }, [valor]);
  return (
    <input
      inputMode={permitirNegativo ? 'text' : 'decimal'}
      autoComplete="off"
      value={texto}
      onChange={(e) => {
        const negativo = permitirNegativo && e.target.value.trim().startsWith('-');
        const t = (negativo ? '-' : '') + formatearMientrasEscribe(e.target.value, decimales);
        setTexto(t);
        const n = leerMonto(t);
        ultimo.current = n;
        onCambio(n);
      }}
      className={cx(claseInput, 'tabular', className)}
      style={autoAncho ? { ...style, width: `${Math.max(1, texto.length) * 0.95 + 0.6}ch` } : style}
      {...p}
    />
  );
}

/** Monto grande de los formularios: «$» 30 px gris + número 44 px / 800. */
export function MontoGrande({ etiqueta, valor, onCambio, moneda = 'ARS', tono = 'texto', autoFocus }: {
  etiqueta: string; valor: number | null; onCambio: (n: number | null) => void; moneda?: 'ARS' | 'USD'; tono?: 'texto' | 'ingreso'; autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col items-center py-2">
      <label htmlFor={id} className="text-[13px] font-semibold text-texto2">
        {etiqueta}
      </label>
      <div className="flex max-w-full items-baseline justify-center gap-1.5">
        <span className="text-[30px] font-bold text-texto2" aria-hidden>
          {moneda === 'USD' ? 'US$' : '$'}
        </span>
        <InputMonto
          id={id}
          valor={valor}
          onCambio={onCambio}
          autoFocus={autoFocus}
          placeholder="0"
          autoAncho
          className={cx(
            '!h-auto min-w-[1.5ch] max-w-[12ch] !border-0 !bg-transparent !p-0 text-center !text-[44px] !font-extrabold tracking-tight',
            tono === 'ingreso' ? '!text-ingreso' : '!text-texto',
          )}
        />
      </div>
    </div>
  );
}

// ---------- Hoja inferior y diálogos ----------

export function Hoja({ abierta, onCerrar, titulo, sub, children }: { abierta: boolean; onCerrar: () => void; titulo?: string; sub?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const inicioY = useRef<number | null>(null);
  const [arrastre, setArrastre] = useState(0);
  useEffect(() => {
    if (!abierta) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = prev;
    };
  }, [abierta, onCerrar]);
  if (!abierta) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="animar-velo absolute inset-0 bg-velo" onClick={onCerrar} />
      <div
        ref={ref}
        tabIndex={-1}
        className="animar-hoja sin-barra relative max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[24px] bg-superficie px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-2 outline-none md:rounded-[24px]"
        style={{ transform: arrastre ? `translateY(${arrastre}px)` : undefined }}
        onTouchStart={(e) => {
          if ((ref.current?.scrollTop ?? 0) <= 0) inicioY.current = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (inicioY.current == null) return;
          setArrastre(Math.max(0, e.touches[0].clientY - inicioY.current));
        }}
        onTouchEnd={() => {
          if (arrastre > 90) onCerrar();
          inicioY.current = null;
          setArrastre(0);
        }}
      >
        <div className="mx-auto mb-3 mt-1 h-1.5 w-10 rounded-full bg-borde-campo" aria-hidden />
        {titulo && (
          <div className="mb-4 flex items-start gap-2">
            <div className="flex-1">
              <h2 className="text-[21px] font-extrabold">{titulo}</h2>
              {sub && <p className="mt-0.5 text-[13.5px] font-medium text-texto2">{sub}</p>}
            </div>
            <BotonIcono etiqueta="Cerrar" onClick={onCerrar} className="hidden md:grid">
              <X size={20} aria-hidden />
            </BotonIcono>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** Confirmación simple. */
export function Confirmar({ abierta, titulo, texto, si = 'Borrar', onSi, onNo, peligro = true }: {
  abierta: boolean; titulo: string; texto?: string; si?: string; onSi: () => void; onNo: () => void; peligro?: boolean;
}) {
  return (
    <Hoja abierta={abierta} onCerrar={onNo} titulo={titulo} sub={texto}>
      <div className="flex flex-col gap-2">
        <Boton variante={peligro ? 'peligro' : 'primario'} className="h-[52px]" onClick={onSi}>
          {si}
        </Boton>
        <Boton variante="secundario" className="h-[52px]" onClick={onNo}>
          Cancelar
        </Boton>
      </div>
    </Hoja>
  );
}

export function Errores({ errores }: { errores: string[] }) {
  if (!errores.length) return null;
  return (
    <div role="alert" className="rounded-[14px] bg-gasto-suave px-3.5 py-3 text-[14px] font-semibold text-gasto">
      {errores.map((e) => (
        <div key={e}>{e}</div>
      ))}
    </div>
  );
}
