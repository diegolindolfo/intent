import { createClient } from '@supabase/supabase-js';

/**
 * Obtém as variáveis de ambiente com fallbacks seguros.
 * Se as variáveis não estiverem configuradas, o cliente retornará null
 * e o App entrará automaticamente em modo LocalStorage (Offline).
 */
const supabaseUrl = (typeof process !== 'undefined' ? process.env.SUPABASE_URL : '') || 'https://qgeyaxajeqfwxnkkrcvs.supabase.co';
const supabaseAnonKey = (typeof process !== 'undefined' ? process.env.SUPABASE_ANON_KEY : '') || 'sb_publishable_SlM8NpKFvm2MDtzSwUXlEw_Fv4f3mUH_';

/**
 * Validação para garantir que não chamaremos createClient com valores inválidos,
 * o que causaria o erro "supabaseUrl is required".
 */
const isValidString = (val: string | undefined) => 
  typeof val === 'string' && 
  val.length > 0 && 
  val !== 'undefined' && 
  val !== 'null' &&
  val.startsWith('http');

export const supabase = (isValidString(supabaseUrl) && supabaseAnonKey && supabaseAnonKey.length > 0) 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;