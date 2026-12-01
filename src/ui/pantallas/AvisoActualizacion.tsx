import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';

/** «Hay una versión nueva — Actualizar» (service worker en modo prompt). */
export function AvisoActualizacion() {
  const {
    needRefresh: [hayNueva, setHayNueva],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registro) {
      // Revisar si hay versión nueva cada hora mientras la app está abierta.
      if (registro) setInterval(() => void registro.update(), 60 * 60 * 1000);
    },
  });
  if (!hayNueva) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[70] px-3 pt-[calc(8px+env(safe-area-inset-top))]">
      <div className="mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[#0f172a] px-4 py-3 text-white shadow-lg" role="status">
        <RefreshCw size={18} aria-hidden />
        <span className="flex-1 text-[14.5px] font-semibold">Hay una versión nueva</span>
        <button className="min-h-11 px-2 text-[14.5px] font-bold text-[#9db8ff]" onClick={() => setHayNueva(false)}>
          Después
        </button>
        <button className="min-h-11 rounded-xl bg-primario px-3 text-[14.5px] font-bold" onClick={() => void updateServiceWorker(true)}>
          Actualizar
        </button>
      </div>
    </div>
  );
}
