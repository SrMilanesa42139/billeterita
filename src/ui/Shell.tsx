import { NavLink, Outlet, useLocation } from 'react-router';
import { ChartLine, Ellipsis, House, List, Plus } from 'lucide-react';
import { useApp } from './estado';
import { HojaCargar } from './formularios/HojaCargar';
import { AvisoActualizacion } from './pantallas/AvisoActualizacion';
import { cx } from './componentes';
import { useEffect, type ReactNode } from 'react';
import { actualizarDolar } from '../data/dolarApi';

/** Pantallas con barra de pestañas: Inicio · Movimientos · (+) · Proyección · Más. */
export function Shell() {
  const { abrirHoja, datos } = useApp();
  const auto = datos.ajustes?.dolar_auto ?? true;
  const tipo = datos.ajustes?.tipo_dolar ?? 'bolsa';

  // Dólar automático: al abrir y al volver a la app (como mucho una vez por hora).
  useEffect(() => {
    if (!auto) return;
    void actualizarDolar(tipo);
    const alVolver = () => document.visibilityState === 'visible' && void actualizarDolar(tipo);
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [auto, tipo]);

  return (
    <>
      <AvisoActualizacion />
      <main>
        <Outlet />
      </main>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-superficie pb-safe"
      >
        <div className="mx-auto grid h-[86px] max-w-xl grid-cols-5 items-start pt-2">
          <Pestana a="/" texto="Inicio" icono={<House size={23} aria-hidden />} />
          <Pestana a="/movimientos" texto="Movimientos" icono={<List size={23} aria-hidden />} />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={abrirHoja}
              aria-label="Cargar"
              className="-mt-[26px] grid size-[60px] place-items-center rounded-full bg-primario text-white shadow-mas transition active:scale-95"
            >
              <Plus size={30} strokeWidth={2.5} aria-hidden />
            </button>
          </div>
          <Pestana a="/proyeccion" texto="Proyección" icono={<ChartLine size={23} aria-hidden />} />
          <Pestana a="/mas" texto="Más" icono={<Ellipsis size={23} aria-hidden />} activoEn={['/mas', '/saldos', '/resumen', '/metas', '/fijos', '/tarjetas', '/debitos', '/configuracion', '/respaldo', '/cuenta']} />
        </div>
      </nav>
      <HojaCargar />
    </>
  );
}

function Pestana({ a, texto, icono, activoEn }: { a: string; texto: string; icono: ReactNode; activoEn?: string[] }) {
  const { pathname } = useLocation();
  return (
    <NavLink
      to={a}
      end={a === '/'}
      className={({ isActive }) => {
        const activo = isActive || (activoEn?.some((p) => pathname.startsWith(p)) ?? false);
        return cx('flex min-h-11 flex-col items-center gap-1 text-[11.5px]', activo ? 'font-bold text-primario' : 'font-medium text-texto2');
      }}
    >
      {icono}
      {texto}
    </NavLink>
  );
}
