// Tabla con la primera columna fija y desplazamiento horizontal (Proyección y Resumen).

import type { ReactNode } from 'react';
import { cx } from './componentes';

export interface FilaTabla {
  clave: string;
  titulo: ReactNode;
  sub?: ReactNode;
  valores: ReactNode[];
  tipo?: 'normal' | 'seccion' | 'total' | 'destacada';
  onClick?: () => void;
}

export function TablaFija({ columnas, filas, resaltar, etiqueta }: { columnas: ReactNode[]; filas: FilaTabla[]; resaltar?: number; etiqueta: string }) {
  return (
    <div className="scroll-x -mx-[18px] rounded-b-[20px]" role="region" aria-label={etiqueta} tabIndex={0}>
      <table className="w-max min-w-full border-separate border-spacing-0 text-[13.5px] tabular">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 min-w-[150px] max-w-[170px] border-b border-borde bg-superficie py-2 pl-[18px] pr-3 text-left text-[12px] font-semibold text-texto2">
              Categoría
            </th>
            {columnas.map((c, i) => (
              <th key={i} scope="col" className={cx('min-w-[92px] border-b border-borde px-2.5 py-2 text-right text-[12px] font-semibold whitespace-nowrap', i === resaltar ? 'bg-info-suave text-info' : 'text-texto2')}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const seccion = f.tipo === 'seccion';
            const total = f.tipo === 'total' || f.tipo === 'destacada';
            return (
              <tr key={f.clave} onClick={f.onClick} className={cx(f.onClick && 'cursor-pointer active:opacity-70')}>
                <th
                  scope="row"
                  className={cx(
                    'sticky left-0 z-10 max-w-[170px] border-b border-borde bg-superficie py-2 pl-[18px] pr-3 text-left',
                    seccion ? 'pt-4 text-[12px] font-bold uppercase tracking-[0.04em] text-texto2' : total ? 'font-bold' : 'font-semibold',
                    f.tipo === 'destacada' && 'bg-info-suave',
                  )}
                >
                  <span className="block truncate">{f.titulo}</span>
                  {f.sub && <span className="block truncate text-[11.5px] font-medium text-texto2">{f.sub}</span>}
                </th>
                {f.valores.map((v, i) => (
                  <td
                    key={i}
                    className={cx(
                      'border-b border-borde px-2.5 py-2 text-right whitespace-nowrap',
                      total ? 'font-bold' : 'font-medium',
                      i === resaltar && 'bg-info-suave/60',
                      f.tipo === 'destacada' && 'bg-info-suave',
                    )}
                  >
                    {v}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
