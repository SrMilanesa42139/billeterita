import { useState, type FormEvent, type ReactNode } from 'react';
import { Wallet } from 'lucide-react';
import { supabase } from '../../data/supabase';
import { Boton, Campo, Input, Aviso } from '../componentes';

function Marco({ children, titulo, sub }: { children: ReactNode; titulo: string; sub: string }) {
  return (
    <div className="flex min-h-dvh flex-col bg-fondo pt-safe pb-safe">
      <div className="bg-encabezado px-6 pb-24 pt-16 text-white">
        <div className="mx-auto max-w-md">
          <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-white/15" aria-hidden>
            <Wallet size={30} />
          </div>
          <h1 className="text-[32px] font-extrabold tracking-tight">{titulo}</h1>
          <p className="mt-1 text-[15px] text-sobre-primario">{sub}</p>
        </div>
      </div>
      <div className="-mt-16 px-4">
        <div className="mx-auto max-w-md rounded-[20px] bg-superficie p-5 shadow-tarjeta">{children}</div>
      </div>
    </div>
  );
}

export function Login() {
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setEnviando(true);
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password: clave });
    setEnviando(false);
    if (error) setError(error.message === 'Invalid login credentials' ? 'El email o la contraseña no son correctos.' : navigator.onLine ? error.message : 'Sin conexión. Probá de nuevo cuando tengas internet.');
  }

  async function olvide() {
    setError(null);
    if (!email.trim()) {
      setError('Escribí tu email y tocá de nuevo «Olvidé mi contraseña».');
      return;
    }
    const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}${location.pathname}` });
    if (error) setError(error.message);
    else setInfo('Te mandamos un mail para crear una contraseña nueva. Abrilo y seguí los pasos.');
  }

  return (
    <Marco titulo="Billeterita" sub="Tus gastos, cuentas y metas en pesos y dólares.">
      <form onSubmit={entrar} className="flex flex-col gap-4">
        <Campo etiqueta="Email">{(id) => <Input id={id} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Campo>
        <Campo etiqueta="Contraseña">
          {(id) => <Input id={id} type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />}
        </Campo>
        {error && <Aviso tono="gasto">{error}</Aviso>}
        {info && <Aviso tono="ingreso">{info}</Aviso>}
        <Boton type="submit" className="h-[54px] text-[17px]" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Boton>
        <Boton variante="texto" onClick={olvide}>
          Olvidé mi contraseña
        </Boton>
      </form>
      <p className="mt-3 text-center text-[12.5px] text-texto2">En el iPhone, iniciá sesión desde el ícono de la pantalla de inicio (no desde Safari).</p>
    </Marco>
  );
}

export function NuevaContrasena({ alTerminar }: { alTerminar: () => void }) {
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (clave.length < 8) {
      setError('Usá al menos 8 caracteres.');
      return;
    }
    const { error } = await supabase!.auth.updateUser({ password: clave });
    if (error) setError(error.message);
    else setListo(true);
  }
  return (
    <Marco titulo="Nueva contraseña" sub="Elegí una contraseña nueva para entrar.">
      {listo ? (
        <div className="flex flex-col gap-4">
          <Aviso tono="ingreso">Listo, ya podés usar tu nueva contraseña.</Aviso>
          <Boton className="h-[54px]" onClick={alTerminar}>
            Seguir
          </Boton>
        </div>
      ) : (
        <form onSubmit={guardar} className="flex flex-col gap-4">
          <Campo etiqueta="Contraseña nueva">
            {(id) => <Input id={id} type="password" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} />}
          </Campo>
          {error && <Aviso tono="gasto">{error}</Aviso>}
          <Boton type="submit" className="h-[54px]">
            Guardar
          </Boton>
        </form>
      )}
    </Marco>
  );
}
