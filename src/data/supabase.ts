import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/**
 * Cliente de Supabase. Es null si no se configuraron las variables:
 * en ese caso la app funciona en «modo local» (los datos quedan solo en este dispositivo).
 * Solo se usa la publishable key (sb_publishable_…): es pública por diseño y la seguridad la da RLS.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'billeterita-auth' },
      })
    : null;

export const modoLocal = !supabase;
