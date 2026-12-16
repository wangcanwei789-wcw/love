import { createClient, type AuthChangeEvent, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { CoupleMember } from '@/types/love';

export const PHOTO_BUCKET = 'love-photos';

export type TypedSupabaseClient = SupabaseClient<Database>;

let cachedClient: TypedSupabaseClient | null = null;

export function getSupabaseConfig() {
  const url = import.meta.env.PUBLIC_SUPABASE_URL ?? '';
  const publishableKey =
    import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY ||
    '';
  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, publishableKey } = getSupabaseConfig();
  return Boolean(url && publishableKey);
}

export function getSupabaseClient(): TypedSupabaseClient {
  if (cachedClient) return cachedClient;

  const { url, publishableKey } = getSupabaseConfig();
  if (!url || !publishableKey) {
    throw new Error(
      '[Supabase] 缺少 PUBLIC_SUPABASE_URL 或 PUBLIC_SUPABASE_PUBLISHABLE_KEY 环境变量。'
    );
  }

  cachedClient = createClient<Database>(url, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}

// --- Auth helpers (couple login & whitelist check) ---

export async function signInWithPassword(email: string, password: string) {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const client = getSupabaseClient();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getUser();
  if (error) return null;
  return data.user;
}

export async function getCoupleMemberProfile(): Promise<CoupleMember | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('couple_members')
    .select('user_id, display_name, created_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error || !data) return null;
  return {
    userId: data.user_id,
    displayName: data.display_name,
    createdAt: data.created_at,
  };
}

export async function isCoupleMember(): Promise<boolean> {
  const profile = await getCoupleMemberProfile();
  return profile !== null;
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void
) {
  const client = getSupabaseClient();
  return client.auth.onAuthStateChange(callback);
}

// --- Storage helpers (love-photos bucket) ---

export async function uploadPhotoFile(
  file: File,
  folder = 'uploads'
): Promise<{ storagePath: string; publicUrl: string }> {
  const client = getSupabaseClient();
  const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() : 'jpg';
  const storagePath = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const { error } = await client.storage.from(PHOTO_BUCKET).upload(storagePath, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw error;

  const { data } = client.storage.from(PHOTO_BUCKET).getPublicUrl(storagePath);
  return {
    storagePath,
    publicUrl: data.publicUrl,
  };
}

export async function deletePhotoFile(storagePath: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.storage.from(PHOTO_BUCKET).remove([storagePath]);
  if (error) throw error;
}
