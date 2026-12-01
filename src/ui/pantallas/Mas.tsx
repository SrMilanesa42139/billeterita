import { useNavigate } from 'react-router';
import { BarChart3, CalendarClock, CreditCard, DatabaseBackup, Repeat, Settings, Target, UserRound, Wallet } from 'lucide-react';
import { Fila, IconoCirculo, Pantalla, Tarjeta } from '../componentes';

const OPCIONES = [
  { a: '/saldos', titulo: 'Saldos', sub: 'Cuánto tenés en cada cuenta', icono: <Wallet size={20} />, tono: 'info' as const },
  { a: '/resumen', titulo: 'Resumen mensual', sub: 'Ingresos y gastos mes por mes', icono: <BarChart3 size={20} />, tono: 'ingreso' as const },
  { a: '/metas', titulo: 'Metas', sub: 'Tus objetivos de ahorro', icono: <Target size={20} />, tono: 'aviso' as const },
  { a: '/fijos', titulo: 'Fijos', sub: 'Lo que cobrás o pagás siempre', icono: <CalendarClock size={20} />, tono: 'traslado' as const },
  { a: '/tarjetas', titulo: 'Tarjetas', sub: 'Compras en cuotas y lo que falta pagar', icono: <CreditCard size={20} />, tono: 'info' as const },
  { a: '/debitos', titulo: 'Débitos automáticos', sub: 'Luz, gas, seguro… y sus avisos', icono: <Repeat size={20} />, tono: 'traslado' as const },
];
const AJUSTES = [
  { a: '/configuracion', titulo: 'Configuración', sub: 'Cuentas, categorías, tarjetas y dólar', icono: <Settings size={20} />, tono: 'info' as const },
  { a: '/respaldo', titulo: 'Respaldo', sub: 'Exportar a Excel o JSON, importar', icono: <DatabaseBackup size={20} />, tono: 'ingreso' as const },
  { a: '/cuenta', titulo: 'Cuenta', sub: 'Sesión, sincronización y versión', icono: <UserRound size={20} />, tono: 'traslado' as const },
];

export function Mas() {
  const navigate = useNavigate();
  const lista = (xs: typeof OPCIONES) => (
    <Tarjeta as="div" className="!py-2">
      <div className="divide-y divide-borde">
        {xs.map((o) => (
          <Fila key={o.a} onClick={() => navigate(o.a)} icono={<IconoCirculo tono={o.tono}>{o.icono}</IconoCirculo>} titulo={o.titulo} sub={o.sub} className="min-h-[60px]" />
        ))}
      </div>
    </Tarjeta>
  );
  return (
    <Pantalla titulo="Más" volver={false}>
      <div className="flex flex-col gap-[14px]">
        {lista(OPCIONES)}
        {lista(AJUSTES)}
      </div>
    </Pantalla>
  );
}
