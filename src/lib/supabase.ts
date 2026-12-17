import { createClient, type AuthChangeEvent, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import { defaultCharacterProfiles, parseAvatarConfig } from '@/lib/character-presets';
import {
  deletePhotoFromR2,
  getMediaStorageLabel,
  isR2MediaConfigured,
  isR2StoragePath,
  MAX_PHOTO_FILE_SIZE_BYTES,
  MAX_PHOTO_FILE_SIZE_MB,
  uploadPhotoToR2,
  type UploadedPhotoResult,
} from '@/lib/media-storage';
import type { Database, Json } from '@/types/database';
import type { CharacterAppearance, CharacterProfile, CharacterSlot, ChatMessage, CoupleMember } from '@/types/love';

export const PHOTO_BUCKET = 'love-photos';
export {
  getMediaStorageLabel,
  isR2MediaConfigured,
  MAX_PHOTO_FILE_SIZE_BYTES,
  MAX_PHOTO_FILE_SIZE_MB,
};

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

function normalizeSlot(raw: string | null | undefined): CharacterSlot {
  return raw === 'p2' ? 'p2' : 'p1';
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
    .select('user_id, character_slot, display_name, avatar_config, created_at, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error || !data) return null;
  const slot = normalizeSlot(data.character_slot);
  return {
    userId: data.user_id,
    slot,
    displayName: data.display_name,
    avatar: parseAvatarConfig(data.avatar_config, slot),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function listCharacterProfiles(): Promise<Record<CharacterSlot, CharacterProfile>> {
  const fallback = defaultCharacterProfiles();
  if (!isSupabaseConfigured()) return fallback;

  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('character_profiles')
      .select('character_slot, display_name, avatar_config, updated_at');

    if (error || !data) return fallback;

    for (const row of data) {
      const slot = normalizeSlot(row.character_slot);
      fallback[slot] = {
        slot,
        displayName: row.display_name || fallback[slot].displayName,
        avatar: parseAvatarConfig(row.avatar_config, slot),
        updatedAt: row.updated_at,
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function updateMyCoupleProfile(patch: {
  displayName?: string;
  avatar?: CharacterAppearance;
}): Promise<CoupleMember> {
  const user = await getCurrentUser();
  if (!user) throw new Error('尚未登录，无法保存个人资料');

  const client = getSupabaseClient();
  const payload: Database['public']['Tables']['couple_members']['Update'] = {};
  if (patch.displayName !== undefined) payload.display_name = patch.displayName.trim();
  if (patch.avatar !== undefined) payload.avatar_config = patch.avatar as unknown as NonNullable<Json>;

  const { data, error } = await client
    .from('couple_members')
    .update(payload)
    .eq('user_id', user.id)
    .select('user_id, character_slot, display_name, avatar_config, created_at, updated_at')
    .single();

  if (error) throw error;
  const slot = normalizeSlot(data.character_slot);
  return {
    userId: data.user_id,
    slot,
    displayName: data.display_name,
    avatar: parseAvatarConfig(data.avatar_config, slot),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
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

// --- Storage helpers (Cloudflare R2 primary + Supabase Storage legacy fallback) ---

async function getValidAccessToken(): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;

  let session = data.session;
  const nowSec = Math.floor(Date.now() / 1000);
  if (session && session.expires_at && session.expires_at - nowSec < 60) {
    const refreshed = await client.auth.refreshSession();
    if (!refreshed.error && refreshed.data.session) {
      session = refreshed.data.session;
    }
  }

  if (!session?.access_token) {
    throw new Error('尚未登录或登录态已过期，请重新登录后再操作');
  }

  return session.access_token;
}

export async function uploadPhotoFile(
  file: File,
  folder = 'uploads'
): Promise<UploadedPhotoResult> {
  if (file.size > MAX_PHOTO_FILE_SIZE_BYTES) {
    throw new Error(`图片「${file.name}」体积超过 ${MAX_PHOTO_FILE_SIZE_MB}MB 限制`);
  }

  if (isR2MediaConfigured()) {
    const accessToken = await getValidAccessToken();
    return uploadPhotoToR2(file, folder, accessToken);
  }

  const client = getSupabaseClient();
  const rawExt = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() : '';
  const ext = rawExt && /^[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : 'jpg';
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
  if (isR2StoragePath(storagePath)) {
    const accessToken = await getValidAccessToken();
    await deletePhotoFromR2(storagePath, accessToken);
    return;
  }

  const client = getSupabaseClient();
  const { error } = await client.storage.from(PHOTO_BUCKET).remove([storagePath]);
  if (error) throw error;
}

// --- Two-player private chat helpers (chat_messages table) ---

export async function listChatMessages(limit = 100): Promise<ChatMessage[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('chat_messages')
    .select('id, sender_slot, sender_name, content, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? [])
    .map((row) => ({
      id: row.id,
      senderSlot: normalizeSlot(row.sender_slot),
      senderName: row.sender_name,
      content: row.content,
      createdAt: row.created_at,
    }))
    .reverse();
}

export async function insertChatMessage(msg: {
  id: string;
  senderSlot: CharacterSlot;
  senderName: string;
  content: string;
}): Promise<ChatMessage> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('chat_messages')
    .insert({
      id: msg.id,
      sender_slot: msg.senderSlot,
      sender_name: msg.senderName,
      content: msg.content,
    })
    .select('id, sender_slot, sender_name, content, created_at')
    .single();

  if (error) throw error;
  return {
    id: data.id,
    senderSlot: normalizeSlot(data.sender_slot),
    senderName: data.sender_name,
    content: data.content,
    createdAt: data.created_at,
  };
}
