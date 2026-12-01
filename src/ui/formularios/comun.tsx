// Piezas compartidas por los formularios de carga.

import { useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { BotonIcono, BotonPie, Chip, Confirmar, Errores, Input, cx } from '../componentes';
import { useApp, useAvisar } from '../estado';
import { borrar, deshacer, guardar } from '../../data/acciones';
import type { Base, NombreTabla } from '../../domain/tipos';
import { fmtDiaMes } from '../../domain/dinero';
import { sumarDias } from '../../domain/fechas';

export interface EstadoNav {
  desdeHoja?: boolean;
}

/** Marco de formulario: barra superior con flecha atrás, contenido y botón al pie. */
export function Formulario({ titulo, children, textoGuardar, onGuardar, errores, onBorrar }: {
  titulo: string;
  children: ReactNode;
  textoGuardar: string;
  onGuardar: () => void | Promise<void>;
  errores: string[];
  onBorrar?: () => void;
}) {
  const volver = useVolver();
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      await onGuardar();
    } finally {
      setEnviando(false);
    }
  }
  return (
    <form onSubmit={enviar} noValidate className="mx-auto min-h-dvh max-w-xl bg-superficie px-5 pb-[calc(110px+env(safe-area-inset-bottom))] pt-safe md:my-6 md:min-h-0 md:rounded-[24px] md:shadow-tarjeta">
      <header className="sticky top-0 z-20 -mx-5 mb-2 flex min-h-[60px] items-center gap-2 bg-superficie/95 px-5 pt-safe backdrop-blur">
        <BotonIcono etiqueta="Volver" onClick={volver}>
          <ChevronLeft size={22} aria-hidden />
        </BotonIcono>
        <h1 className="flex-1 text-center text-[17px] font-bold">{titulo}</h1>
        {onBorrar ? (
          <BotonIcono etiqueta="Borrar" onClick={() => setConfirmar(true)} className="!bg-gasto-suave !text-gasto">
            <Trash2 size={19} aria-hidden />
          </BotonIcono>
        ) : (
          <span className="w-11" aria-hidden />
        )}
      </header>
      <div className="flex flex-col gap-4">
        {children}
        <Errores errores={errores} />
      </div>
      <BotonPie disabled={enviando}>{textoGuardar}</BotonPie>
      {onBorrar && (
        <Confirmar
          abierta={confirmar}
          titulo="¿Borrar este registro?"
          texto="Se va a quitar de tus cuentas y de todos los cálculos."
          onSi={() => {
            setConfirmar(false);
            onBorrar();
          }}
          onNo={() => setConfirmar(false)}
        />
      )}
    </form>
  );
}

/** Flecha atrás: vuelve a la hoja de carga si se vino desde ahí. */
export function useVolver() {
  const navigate = useNavigate();
  const location = useLocation();
  const { abrirHoja } = useApp();
  return () => {
    const desdeHoja = (location.state as EstadoNav | null)?.desdeHoja;
    if (window.history.length > 1 && location.key !== 'default') navigate(-1);
    else navigate('/', { replace: true });
    if (desdeHoja) setTimeout(abrirHoja, 30);
  };
}

/** Guarda y vuelve (a Inicio si es nuevo; atrás si se editaba) con aviso «Guardado · Deshacer». */
export function useGuardarYVolver() {
  const navigate = useNavigate();
  const location = useLocation();
  const avisar = useAvisar();
  return async <T extends Base>(tabla: NombreTabla, fila: T, texto: string, editando: boolean) => {
    const anterior = await guardar(tabla, fila);
    if (editando && location.key !== 'default') navigate(-1);
    else navigate('/', { replace: true });
    avisar({ texto, accion: { texto: 'Deshacer', hacer: () => deshacer(tabla, fila.id, anterior) } });
  };
}

export function useBorrarYVolver() {
  const navigate = useNavigate();
  const location = useLocation();
  const avisar = useAvisar();
  return async (tabla: NombreTabla, id: string, texto = 'Borrado') => {
    const anterior = await borrar(tabla, id);
    if (location.key !== 'default') navigate(-1);
    else navigate('/', { replace: true });
    avisar({ texto, accion: { texto: 'Deshacer', hacer: () => deshacer(tabla, id, anterior) } });
  };
}

/** Fecha: «Hoy · 28/11», «Ayer» u «Otra fecha». */
export function SelectorFecha({ valor, onCambio }: { valor: string; onCambio: (f: string) => void }) {
  const { hoy } = useApp();
  const ayer = sumarDias(hoy, -1);
  const [otra, setOtra] = useState(valor !== hoy && valor !== ayer);
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] font-semibold text-texto2">Fecha</legend>
      <div className="flex flex-wrap gap-2">
        <Chip activo={!otra && valor === hoy} onClick={() => (setOtra(false), onCambio(hoy))}>
          Hoy · {fmtDiaMes(hoy)}
        </Chip>
        <Chip activo={!otra && valor === ayer} onClick={() => (setOtra(false), onCambio(ayer))}>
          Ayer
        </Chip>
        <Chip activo={otra} onClick={() => setOtra(true)}>
          {otra ? fmtDiaMes(valor) : 'Otra fecha'}
        </Chip>
      </div>
      {otra && <Input type="date" aria-label="Otra fecha" value={valor} min="2000-01-01" max="2100-12-31" onChange={(e) => e.target.value && onCambio(e.target.value)} className="mt-1" />}
    </fieldset>
  );
}

export function Descripcion({ valor, onCambio, etiqueta = 'Descripción (opcional)', placeholder = 'Ej.: compra semanal' }: {
  valor: string; onCambio: (s: string) => void; etiqueta?: string; placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-texto2">{etiqueta}</span>
      <Input value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} maxLength={200} />
    </label>
  );
}

/** Categorías como chips: las más usadas primero; «Más…» muestra todas. */
export function ChipsCategorias({ categorias, valor, onCambio, tono }: {
  categorias: { id: string; nombre: string; usos: number }[]; valor: string; onCambio: (id: string) => void; tono?: 'ingreso';
}) {
  const [todas, setTodas] = useState(false);
  const orden = [...categorias].sort((a, b) => b.usos - a.usos);
  const visibles = todas ? categorias : orden.slice(0, 6);
  const seleccionadaOculta = valor && !visibles.some((c) => c.id === valor);
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] font-semibold text-texto2">Categoría</legend>
      <div className="flex flex-wrap gap-2">
        {seleccionadaOculta && (
          <Chip activo tono={tono}>
            {categorias.find((c) => c.id === valor)?.nombre}
          </Chip>
        )}
        {visibles.map((c) => (
          <Chip key={c.id} activo={c.id === valor} tono={tono} onClick={() => onCambio(c.id)}>
            {c.nombre}
          </Chip>
        ))}
        {categorias.length > 6 && (
          <Chip onClick={() => setTodas((t) => !t)} className={cx(todas && '!bg-segmento')}>
            {todas ? 'Menos' : 'Más…'}
          </Chip>
        )}
      </div>
    </fieldset>
  );
}

const ULTIMA_CUENTA = 'billeterita-ultima-cuenta';
export const ultimaCuenta = () => localStorage.getItem(ULTIMA_CUENTA);
export const recordarCuenta = (id: string) => localStorage.setItem(ULTIMA_CUENTA, id);
