import { createClient } from '@supabase/supabase-js';
import { deletePhotoFile, getSupabaseClient, type TypedSupabaseClient } from '@/lib/supabase';
import type {
  DataProvider,
  PhotoAlbumInput,
  PhotoAlbumUpdate,
  PhotoUpdate,
  TimelineEventUpdate,
} from '@/services/provider';
import type { Database } from '@/types/database';
import type {
  Anniversary,
  DiaryEntry,
  PhotoAlbum,
  PhotoItem,
  RecordId,
  TimelineEvent,
  WishlistItem,
} from '@/types/love';

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

type TimelineRow = Database['public']['Tables']['timeline_events']['Row'];
type DiaryRow = Database['public']['Tables']['diary_entries']['Row'];
type PhotoAlbumRow = Database['public']['Tables']['photo_albums']['Row'];
type PhotoRow = Database['public']['Tables']['photos']['Row'];
type AnniversaryRow = Database['public']['Tables']['anniversaries']['Row'];
type WishlistRow = Database['public']['Tables']['wishlist_items']['Row'];

function mapTimelineRow(row: TimelineRow): TimelineEvent {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    location: row.location ?? undefined,
    summary: row.summary ?? undefined,
    tags: row.tags.length > 0 ? row.tags : undefined,
    coverUrl: row.cover_url ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDiaryRow(row: DiaryRow): DiaryEntry {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    date: row.date,
    author: row.author ?? undefined,
    mood: row.mood ?? undefined,
    tags: row.tags.length > 0 ? row.tags : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPhotoAlbumRow(row: PhotoAlbumRow): PhotoAlbum {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    coverUrl: row.cover_url ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPhotoRow(row: PhotoRow): PhotoItem {
  return {
    id: row.id,
    url: row.url,
    storagePath: row.storage_path ?? undefined,
    caption: row.caption ?? undefined,
    takenAt: row.taken_at ?? undefined,
    location: row.location ?? undefined,
    albumId: row.album_id ?? null,
    album: row.album ?? undefined,
    createdAt: row.created_at,
  };
}

function mapAnniversaryRow(row: AnniversaryRow): Anniversary {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    recurring: row.recurring,
    note: row.note ?? undefined,
  };
}

function mapWishlistRow(row: WishlistRow): WishlistItem {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    completedAt: row.completed_at ?? undefined,
    note: row.note ?? undefined,
    createdAt: row.created_at,
  };
}

export class SupabaseProvider implements DataProvider {
  readonly kind = 'supabase' as const;
  private client: TypedSupabaseClient | null = null;

  constructor(private readonly config?: SupabaseConfig) {}

  isConfigured(): boolean {
    if (this.config) {
      return Boolean(this.config.url && this.config.publishableKey);
    }
    return Boolean(
      import.meta.env.PUBLIC_SUPABASE_URL &&
        (import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || import.meta.env.PUBLIC_SUPABASE_ANON_KEY)
    );
  }

  private getClient(): TypedSupabaseClient {
    if (this.client) return this.client;

    if (this.config?.url && this.config?.publishableKey) {
      this.client = createClient<Database>(this.config.url, this.config.publishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      return this.client;
    }

    this.client = getSupabaseClient();
    return this.client;
  }

  // --- Timeline ---

  async listTimelineEvents(): Promise<TimelineEvent[]> {
    const { data, error } = await this.getClient()
      .from('timeline_events')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapTimelineRow);
  }

  async createTimelineEvent(
    input: Omit<TimelineEvent, 'id' | 'createdAt'>
  ): Promise<TimelineEvent> {
    const { data, error } = await this.getClient()
      .from('timeline_events')
      .insert({
        title: input.title,
        date: input.date,
        location: input.location ?? null,
        summary: input.summary ?? null,
        tags: input.tags ?? [],
        cover_url: input.coverUrl ?? null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapTimelineRow(data);
  }

  async updateTimelineEvent(id: RecordId, patch: TimelineEventUpdate): Promise<TimelineEvent> {
    const payload: Database['public']['Tables']['timeline_events']['Update'] = {};
    if (patch.title !== undefined) payload.title = patch.title;
    if (patch.date !== undefined) payload.date = patch.date;
    if (patch.location !== undefined) payload.location = patch.location;
    if (patch.summary !== undefined) payload.summary = patch.summary;
    if (patch.tags !== undefined) payload.tags = patch.tags;
    if (patch.coverUrl !== undefined) payload.cover_url = patch.coverUrl;

    const { data, error } = await this.getClient()
      .from('timeline_events')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return mapTimelineRow(data);
  }

  async deleteTimelineEvent(id: RecordId): Promise<void> {
    const { error } = await this.getClient().from('timeline_events').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Diary ---

  async listDiaryEntries(): Promise<DiaryEntry[]> {
    const { data, error } = await this.getClient()
      .from('diary_entries')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapDiaryRow);
  }

  async createDiaryEntry(input: Omit<DiaryEntry, 'id' | 'createdAt'>): Promise<DiaryEntry> {
    const { data, error } = await this.getClient()
      .from('diary_entries')
      .insert({
        title: input.title,
        content: input.content,
        date: input.date,
        author: input.author ?? null,
        mood: input.mood ?? null,
        tags: input.tags ?? [],
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapDiaryRow(data);
  }

  async deleteDiaryEntry(id: RecordId): Promise<void> {
    const { error } = await this.getClient().from('diary_entries').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Photo Albums ---

  async listPhotoAlbums(): Promise<PhotoAlbum[]> {
    const { data, error } = await this.getClient()
      .from('photo_albums')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapPhotoAlbumRow);
  }

  async createPhotoAlbum(input: PhotoAlbumInput): Promise<PhotoAlbum> {
    const name = input.name.trim();
    const description = input.description?.trim() || null;
    const { data, error } = await this.getClient()
      .from('photo_albums')
      .insert({
        name,
        description,
        cover_url: input.coverUrl ?? null,
      })
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') throw new Error('已存在同名照片集，请换一个名称');
      throw error;
    }
    return mapPhotoAlbumRow(data);
  }

  async updatePhotoAlbum(id: RecordId, patch: PhotoAlbumUpdate): Promise<PhotoAlbum> {
    const payload: Database['public']['Tables']['photo_albums']['Update'] = {};
    if (patch.name !== undefined) payload.name = patch.name.trim();
    if (patch.description !== undefined) payload.description = patch.description?.trim() || null;
    if (patch.coverUrl !== undefined) payload.cover_url = patch.coverUrl;

    const { data, error } = await this.getClient()
      .from('photo_albums')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') throw new Error('已存在同名照片集，请换一个名称');
      throw error;
    }
    return mapPhotoAlbumRow(data);
  }

  async deletePhotoAlbum(id: RecordId): Promise<void> {
    const { error } = await this.getClient().from('photo_albums').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Gallery ---

  async listPhotos(): Promise<PhotoItem[]> {
    const { data, error } = await this.getClient()
      .from('photos')
      .select('*')
      .order('taken_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapPhotoRow);
  }

  async createPhoto(input: Omit<PhotoItem, 'id' | 'createdAt'>): Promise<PhotoItem> {
    const { data, error } = await this.getClient()
      .from('photos')
      .insert({
        url: input.url,
        storage_path: input.storagePath ?? null,
        caption: input.caption ?? null,
        taken_at: input.takenAt ?? null,
        location: input.location ?? null,
        album_id: input.albumId ?? null,
        album: input.album ?? null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapPhotoRow(data);
  }

  async updatePhoto(id: RecordId, patch: PhotoUpdate): Promise<PhotoItem> {
    const payload: Database['public']['Tables']['photos']['Update'] = {};
    if (patch.caption !== undefined) payload.caption = patch.caption;
    if (patch.takenAt !== undefined) payload.taken_at = patch.takenAt;
    if (patch.location !== undefined) payload.location = patch.location;
    if (patch.albumId !== undefined) payload.album_id = patch.albumId;
    if (patch.album !== undefined) payload.album = patch.album;

    const { data, error } = await this.getClient()
      .from('photos')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return mapPhotoRow(data);
  }

  async updatePhotosDate(ids: RecordId[], takenAt: string | null): Promise<PhotoItem[]> {
    if (!ids.length) return [];
    const { data, error } = await this.getClient()
      .from('photos')
      .update({ taken_at: takenAt })
      .in('id', ids)
      .select('*');

    if (error) throw error;
    return (data ?? []).map(mapPhotoRow);
  }

  async movePhotos(
    ids: RecordId[],
    albumId: RecordId | null,
    albumName?: string | null
  ): Promise<PhotoItem[]> {
    if (!ids.length) return [];
    const { data, error } = await this.getClient()
      .from('photos')
      .update({
        album_id: albumId,
        album: albumId ? (albumName ?? null) : null,
      })
      .in('id', ids)
      .select('*');

    if (error) throw error;
    return (data ?? []).map(mapPhotoRow);
  }

  async deletePhoto(id: RecordId): Promise<void> {
    const client = this.getClient();
    const { data: existing } = await client
      .from('photos')
      .select('storage_path')
      .eq('id', id)
      .maybeSingle();

    const { error } = await client.from('photos').delete().eq('id', id);
    if (error) throw error;

    if (existing?.storage_path) {
      await deletePhotoFile(existing.storage_path).catch(() => {
        // Storage cleanup is best-effort after DB record deletion
      });
    }
  }

  // --- Anniversaries ---

  async listAnniversaries(): Promise<Anniversary[]> {
    const { data, error } = await this.getClient()
      .from('anniversaries')
      .select('*')
      .order('date', { ascending: true });

    if (error) throw error;
    return (data ?? []).map(mapAnniversaryRow);
  }

  async createAnniversary(input: Omit<Anniversary, 'id'>): Promise<Anniversary> {
    const { data, error } = await this.getClient()
      .from('anniversaries')
      .insert({
        title: input.title,
        date: input.date,
        recurring: input.recurring,
        note: input.note ?? null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapAnniversaryRow(data);
  }

  async deleteAnniversary(id: RecordId): Promise<void> {
    const { error } = await this.getClient().from('anniversaries').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Wishlist ---

  async listWishlist(): Promise<WishlistItem[]> {
    const { data, error } = await this.getClient()
      .from('wishlist_items')
      .select('*')
      .order('completed', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapWishlistRow);
  }

  async createWishlistItem(input: Omit<WishlistItem, 'id' | 'createdAt'>): Promise<WishlistItem> {
    const { data, error } = await this.getClient()
      .from('wishlist_items')
      .insert({
        title: input.title,
        completed: input.completed,
        completed_at: input.completedAt ?? null,
        note: input.note ?? null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapWishlistRow(data);
  }

  async toggleWishlistItem(id: RecordId, completed: boolean): Promise<WishlistItem> {
    const { data, error } = await this.getClient()
      .from('wishlist_items')
      .update({
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return mapWishlistRow(data);
  }

  async deleteWishlistItem(id: RecordId): Promise<void> {
    const { error } = await this.getClient().from('wishlist_items').delete().eq('id', id);
    if (error) throw error;
  }
}
