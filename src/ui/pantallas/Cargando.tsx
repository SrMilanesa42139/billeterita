import { Wallet } from 'lucide-react';

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-fondo" role="status">
      <div className="flex flex-col items-center gap-3 text-texto2">
        <div className="grid size-14 animate-pulse place-items-center rounded-2xl bg-primario text-white" aria-hidden>
          <Wallet size={28} />
        </div>
        <span className="text-[14px] font-semibold">{texto}</span>
      </div>
    </div>
  );
}
