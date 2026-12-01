import { useMemo, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight, CreditCard, Repeat } from 'lucide-react';
import { Boton, Hoja, IconoCirculo } from '../componentes';
import { useApp } from '../estado';
import { fmtMonto } from '../../domain/dinero';
import { sumarDias } from '../../domain/fechas';

/** (+) ¿Qué querés cargar? */
export function HojaCargar() {
  const { hojaAbierta, cerrarHoja, calc, hoy } = useApp();
  const navigate = useNavigate();
  const ir = (ruta: string) => {
    cerrarHoja();
    navigate(ruta, { state: { desdeHoja: true } });
  };

  const recientes = useMemo(() => {
    const desde = sumarDias(hoy, -75);
    const grupos = new Map<string, { n: number; ultima: string; ruta: string; texto: string }>();
    for (const m of calc.ctx.movimientos) {
      if (m.fecha < desde) continue;
      const cat = calc.ctx.categoria.get(m.categoria_id);
      const cta = calc.ctx.cuenta.get(m.cuenta_id);
      if (!cat || !cta || cat.archivada || cta.archivada) continue;
      const clave = `m|${m.categoria_id}|${m.cuenta_id}|${m.monto}|${m.descripcion ?? ''}`;
      const g = grupos.get(clave);
      const texto = `${m.descripcion?.trim() || cat.nombre} · ${fmtMonto(m.monto, cta.moneda)}`;
      if (g) {
        g.n++;
        if (m.fecha > g.ultima) g.ultima = m.fecha;
      } else grupos.set(clave, { n: 1, ultima: m.fecha, ruta: `/cargar/movimiento?repetir=${m.id}`, texto });
    }
    for (const t of calc.ctx.traslados) {
      if (t.fecha < desde) continue;
      const cta = calc.ctx.cuenta.get(t.desde_cuenta_id);
      if (!cta || cta.archivada) continue;
      const clave = `t|${t.desde_cuenta_id}|${t.hacia_cuenta_id}|${t.hacia_tarjeta_id}|${t.sale}|${t.descripcion ?? ''}`;
      const g = grupos.get(clave);
      const texto = `${t.descripcion?.trim() || 'Traslado'} · ${fmtMonto(t.sale, cta.moneda)}`;
      if (g) {
        g.n++;
        if (t.fecha > g.ultima) g.ultima = t.fecha;
      } else grupos.set(clave, { n: 1, ultima: t.fecha, ruta: `/cargar/traslado?repetir=${t.id}`, texto });
    }
    return [...grupos.values()].sort((a, b) => b.n - a.n || (a.ultima < b.ultima ? 1 : -1)).slice(0, 4);
  }, [calc, hoy]);

  return (
    <Hoja abierta={hojaAbierta} onCerrar={cerrarHoja} titulo="¿Qué querés cargar?" sub="Elegí una opción. La fecha de hoy ya viene puesta.">
      <div className="flex flex-col gap-2.5">
        <Opcion tono="gasto" icono={<ArrowDown size={20} />} titulo="Gasto" sub="Súper, nafta, servicios, salidas…" onClick={() => ir('/cargar/movimiento?tipo=gasto')} />
        <Opcion tono="ingreso" icono={<ArrowUp size={20} />} titulo="Ingreso" sub="Sueldo, trabajos extra, intereses…" onClick={() => ir('/cargar/movimiento?tipo=ingreso')} />
        <Opcion tono="info" icono={<CreditCard size={20} />} titulo="Compra con tarjeta" sub="En 1 pago o en cuotas" onClick={() => ir('/cargar/compra')} />
        <Opcion tono="traslado" icono={<ArrowLeftRight size={20} />} titulo="Traslado" sub="Sacar efectivo, comprar dólares, pagar la tarjeta" onClick={() => ir('/cargar/traslado')} />
        <Opcion tono="traslado" icono={<Repeat size={20} />} titulo="Débito automático de cuenta" sub="Luz, gas, seguro… todos los meses" onClick={() => ir('/cargar/debito')} />
      </div>
      {recientes.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-[13px] font-semibold text-texto2">Repetir uno reciente</p>
          <div className="flex flex-wrap gap-2">
            {recientes.map((r) => (
              <button key={r.ruta} type="button" onClick={() => ir(r.ruta)} className="min-h-10 rounded-full border border-borde-campo bg-campo px-4 text-[14px] font-semibold tabular">
                {r.texto}
              </button>
            ))}
          </div>
        </div>
      )}
      <Boton variante="secundario" className="mt-5 h-[52px] w-full !border-0 !bg-segmento text-[16px]" onClick={cerrarHoja}>
        Cancelar
      </Boton>
    </Hoja>
  );
}

function Opcion({ tono, icono, titulo, sub, onClick }: { tono: 'gasto' | 'ingreso' | 'info' | 'traslado'; icono: ReactNode; titulo: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[68px] w-full items-center gap-3.5 rounded-[16px] border border-borde px-3.5 py-2.5 text-left active:bg-campo">
      <IconoCirculo tono={tono} size={44}>
        {icono}
      </IconoCirculo>
      <span className="flex-1">
        <span className="block text-[16px] font-bold">{titulo}</span>
        <span className="block text-[13px] font-medium text-texto2">{sub}</span>
      </span>
      <ChevronRight size={20} className="text-texto2" aria-hidden />
    </button>
  );
}
