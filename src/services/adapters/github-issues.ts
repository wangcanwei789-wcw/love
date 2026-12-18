import type {
  DataProvider,
  PhotoAlbumInput,
  PhotoAlbumUpdate,
  PhotoUpdate,
  TimelineEventUpdate,
} from '@/services/provider';
import type {
  Anniversary,
  DiaryEntry,
  PhotoAlbum,
  PhotoItem,
  RecordId,
  TimelineEvent,
  WishlistItem,
} from '@/types/love';

export interface GitHubIssuesConfig {
  owner: string;
  repo: string;
}

function notImplemented(method: string): never {
  throw new Error(`[GitHubIssuesProvider] "${method}" 尚未接入，请先实现 GitHub Issues API 调用。`);
}

export class GitHubIssuesProvider implements DataProvider {
  readonly kind = 'github-issues' as const;

  constructor(private readonly config: GitHubIssuesConfig) {}

  isConfigured(): boolean {
    return Boolean(this.config.owner && this.config.repo);
  }

  async listTimelineEvents(): Promise<TimelineEvent[]> {
    return notImplemented('listTimelineEvents');
  }

  async createTimelineEvent(_input: Omit<TimelineEvent, 'id' | 'createdAt'>): Promise<TimelineEvent> {
    return notImplemented('createTimelineEvent');
  }

  async updateTimelineEvent(_id: RecordId, _patch: TimelineEventUpdate): Promise<TimelineEvent> {
    return notImplemented('updateTimelineEvent');
  }

  async deleteTimelineEvent(_id: RecordId): Promise<void> {
    return notImplemented('deleteTimelineEvent');
  }

  async listDiaryEntries(): Promise<DiaryEntry[]> {
    return notImplemented('listDiaryEntries');
  }

  async createDiaryEntry(_input: Omit<DiaryEntry, 'id' | 'createdAt'>): Promise<DiaryEntry> {
    return notImplemented('createDiaryEntry');
  }

  async deleteDiaryEntry(_id: RecordId): Promise<void> {
    return notImplemented('deleteDiaryEntry');
  }

  async listPhotoAlbums(): Promise<PhotoAlbum[]> {
    return notImplemented('listPhotoAlbums');
  }

  async createPhotoAlbum(_input: PhotoAlbumInput): Promise<PhotoAlbum> {
    return notImplemented('createPhotoAlbum');
  }

  async updatePhotoAlbum(_id: RecordId, _patch: PhotoAlbumUpdate): Promise<PhotoAlbum> {
    return notImplemented('updatePhotoAlbum');
  }

  async deletePhotoAlbum(_id: RecordId): Promise<void> {
    return notImplemented('deletePhotoAlbum');
  }

  async listPhotos(): Promise<PhotoItem[]> {
    return notImplemented('listPhotos');
  }

  async createPhoto(_input: Omit<PhotoItem, 'id' | 'createdAt'>): Promise<PhotoItem> {
    return notImplemented('createPhoto');
  }

  async updatePhoto(_id: RecordId, _patch: PhotoUpdate): Promise<PhotoItem> {
    return notImplemented('updatePhoto');
  }

  async updatePhotosDate(_ids: RecordId[], _takenAt: string | null): Promise<PhotoItem[]> {
    return notImplemented('updatePhotosDate');
  }

  async movePhotos(
    _ids: RecordId[],
    _albumId: RecordId | null,
    _albumName?: string | null
  ): Promise<PhotoItem[]> {
    return notImplemented('movePhotos');
  }

  async deletePhoto(_id: RecordId): Promise<void> {
    return notImplemented('deletePhoto');
  }

  async listAnniversaries(): Promise<Anniversary[]> {
    return notImplemented('listAnniversaries');
  }

  async createAnniversary(_input: Omit<Anniversary, 'id'>): Promise<Anniversary> {
    return notImplemented('createAnniversary');
  }

  async deleteAnniversary(_id: RecordId): Promise<void> {
    return notImplemented('deleteAnniversary');
  }

  async listWishlist(): Promise<WishlistItem[]> {
    return notImplemented('listWishlist');
  }

  async createWishlistItem(_input: Omit<WishlistItem, 'id' | 'createdAt'>): Promise<WishlistItem> {
    return notImplemented('createWishlistItem');
  }

  async toggleWishlistItem(_id: RecordId, _completed: boolean): Promise<WishlistItem> {
    return notImplemented('toggleWishlistItem');
  }

  async deleteWishlistItem(_id: RecordId): Promise<void> {
    return notImplemented('deleteWishlistItem');
  }
}
