// Supabase telah dinonaktifkan sepenuhnya; aplikasi menggunakan Firebase Firestore.

export const resolvedSupabaseUrl = '';
export const resolvedSupabaseKey = '';
export const isSupabaseConfigured = false;
export const supabase: null = null;

export function getSupabase(): never {
  throw new Error(
    'Supabase telah dimatikan. Aplikasi ini sekarang menggunakan Cloud Firebase Firestore.'
  );
}
