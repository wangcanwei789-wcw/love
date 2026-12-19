import type {
  Anniversary,
  DiaryEntry,
  PhotoAlbum,
  PhotoItem,
  RecordId,
  TimelineEvent,
  WishlistItem,
} from '@/types/love';

export type ProviderKind = 'supabase' | 'github-issues';

export interface TimelineEventUpdate {
  title?: string;
  date?: string;
  location?: string | null;
  summary?: string | null;
  tags?: string[];
  coverUrl?: string | null;
}

export interface PhotoAlbumInput {
  name: string;
  description?: string;
  coverUrl?: string;
}

export interface PhotoAlbumUpdate {
  name?: string;
  description?: string | null;
  coverUrl?: string | null;
}

export interface PhotoUpdate {
  caption?: string | null;
  takenAt?: string | null;
  location?: string | null;
  albumId?: RecordId | null;
  album?: string | null;
}

export interface DataProvider {
  readonly kind: ProviderKind;

  // Timeline
  listTimelineEvents(): Promise<TimelineEvent[]>;
  createTimelineEvent(input: Omit<TimelineEvent, 'id' | 'createdAt'>): Promise<TimelineEvent>;
  updateTimelineEvent(id: RecordId, patch: TimelineEventUpdate): Promise<TimelineEvent>;
  deleteTimelineEvent(id: RecordId): Promise<void>;

  // Diary
  listDiaryEntries(): Promise<DiaryEntry[]>;
  createDiaryEntry(input: Omit<DiaryEntry, 'id' | 'createdAt'>): Promise<DiaryEntry>;
  deleteDiaryEntry(id: RecordId): Promise<void>;

  // Photo Albums
  listPhotoAlbums(): Promise<PhotoAlbum[]>;
  createPhotoAlbum(input: PhotoAlbumInput): Promise<PhotoAlbum>;
  updatePhotoAlbum(id: RecordId, patch: PhotoAlbumUpdate): Promise<PhotoAlbum>;
  deletePhotoAlbum(id: RecordId): Promise<void>;

  // Gallery
  listPhotos(): Promise<PhotoItem[]>;
  createPhoto(input: Omit<PhotoItem, 'id' | 'createdAt'>): Promise<PhotoItem>;
  updatePhoto(id: RecordId, patch: PhotoUpdate): Promise<PhotoItem>;
  updatePhotosDate(ids: RecordId[], takenAt: string | null): Promise<PhotoItem[]>;
  movePhotos(ids: RecordId[], albumId: RecordId | null, albumName?: string | null): Promise<PhotoItem[]>;
  deletePhoto(id: RecordId): Promise<void>;

  // Anniversaries
  listAnniversaries(): Promise<Anniversary[]>;
  createAnniversary(input: Omit<Anniversary, 'id'>): Promise<Anniversary>;
  deleteAnniversary(id: RecordId): Promise<void>;

  // Wishlist
  listWishlist(): Promise<WishlistItem[]>;
  createWishlistItem(input: Omit<WishlistItem, 'id' | 'createdAt'>): Promise<WishlistItem>;
  toggleWishlistItem(id: RecordId, completed: boolean): Promise<WishlistItem>;
  deleteWishlistItem(id: RecordId): Promise<void>;
}
