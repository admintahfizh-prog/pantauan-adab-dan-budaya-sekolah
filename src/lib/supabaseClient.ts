import { createClient, SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_PUBLIC_SUPABASE_URL = 'https://zuevvzjpalncxsabsrvs.supabase.co';
const DEFAULT_PUBLIC_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1ZXZ2empwYWxuY3hzYWJzcnZzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM4MjQzOTIsImV4cCI6MjEwOTQwMDM5Mn0.D09wuoQjpW-3LpJIc_FdeoF4p8H9QWh9hBB9kJXQSxg';

function getClientEnv(): Record<string, any> {
  return ((import.meta as any)?.env as Record<string, any>) || {};
}

// Smart URL resolver: find any valid Supabase Project URL in env (VITE_ or NEXT_PUBLIC_)
function resolveSupabaseUrl(): string {
  const env = getClientEnv();
  const candidates = [
    env.VITE_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.DATABASE_URL,
  ];
  for (const val of candidates) {
    if (typeof val === 'string' && val.includes('.supabase.co')) {
      const match = val.match(/https:\/\/[a-z0-9_-]+\.supabase\.co/i);
      if (match) return match[0];
    }
  }
  return DEFAULT_PUBLIC_SUPABASE_URL;
}

function resolveSupabaseKey(resolvedUrl: string): string {
  const env = getClientEnv();
  const candidates = [
    env.VITE_SUPABASE_ANON_KEY,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    env.VITE_SUPABASE_PUBLISHABLE_KEY,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string') {
      const key = raw.trim();
      // Only allow public/publishable/anon keys in browser bundle (never secret keys)
      if (key && !key.startsWith('sb_sec') && (key.startsWith('sb_pub') || key.startsWith('eyJ'))) {
        return key;
      }
    }
  }
  if (resolvedUrl === DEFAULT_PUBLIC_SUPABASE_URL) {
    return DEFAULT_PUBLIC_SUPABASE_ANON_KEY;
  }
  return '';
}

export const resolvedSupabaseUrl = resolveSupabaseUrl();
export const resolvedSupabaseKey = resolveSupabaseKey(resolvedSupabaseUrl);

export const isSupabaseConfigured = Boolean(
  resolvedSupabaseUrl &&
    resolvedSupabaseKey &&
    !resolvedSupabaseUrl.includes('your-project')
);

// Create the Supabase client instance if credentials are provided
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(resolvedSupabaseUrl, resolvedSupabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Helper to safely get the Supabase client or throw a descriptive error
 */
export function getSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase client is not configured. Silakan atur VITE_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY.'
    );
  }
  return supabase;
}
