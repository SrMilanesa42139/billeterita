import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import { App } from './App';
import { supabase } from './data/supabase';

async function iniciar() {
  // Links de Supabase (recuperar contraseña) llegan con #access_token=… en la URL,
  // que choca con el HashRouter: se procesan primero y después se limpia el hash.
  const h = window.location.hash;
  if (supabase && /access_token|error_description|type=recovery/.test(h)) {
    if (/type=recovery/.test(h)) sessionStorage.setItem('billeterita-recuperar', '1');
    await supabase.auth.getSession();
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/`);
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void iniciar();
