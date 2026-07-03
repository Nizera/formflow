/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js';

// 1. Get from env
let envUrl = import.meta.env.VITE_SUPABASE_URL || '';
let envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// 2. Check localStorage override (useful for Vercel deploy override or user configuration)
const localUrl = typeof window !== 'undefined' ? localStorage.getItem('FORMFLOW_SUPABASE_URL') : null;
const localKey = typeof window !== 'undefined' ? localStorage.getItem('FORMFLOW_SUPABASE_ANON_KEY') : null;

export const supabaseUrl = localUrl || envUrl || '';
export const supabaseAnonKey = localKey || envKey || '';

export const isSupabaseConfigured = !!(
  supabaseUrl && 
  supabaseAnonKey && 
  !supabaseUrl.includes('your-project') &&
  supabaseUrl !== 'https://placeholder-project.supabase.co'
);

// Dynamic client initialization
export const supabase = isSupabaseConfigured 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : createClient('https://placeholder-project.supabase.co', 'placeholder-anon-key');

export function getSupabaseHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (supabaseUrl) {
    headers['x-supabase-url'] = supabaseUrl;
  }
  if (supabaseAnonKey) {
    headers['x-supabase-anon-key'] = supabaseAnonKey;
  }
  return headers;
}

export function saveLocalSupabaseConfig(url: string, key: string) {
  localStorage.setItem('FORMFLOW_SUPABASE_URL', url.trim());
  localStorage.setItem('FORMFLOW_SUPABASE_ANON_KEY', key.trim());
  window.location.reload();
}

export function clearLocalSupabaseConfig() {
  localStorage.removeItem('FORMFLOW_SUPABASE_URL');
  localStorage.removeItem('FORMFLOW_SUPABASE_ANON_KEY');
  window.location.reload();
}
