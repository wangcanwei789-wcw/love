export type RecordId = string;

export interface CoupleMember {
  userId: string;
  displayName: string;
  createdAt: string;
}

export interface TimelineEvent {
  id: RecordId;
  title: string;
  date: string; // ISO date: YYYY-MM-DD
  location?: string;
  summary?: string;
  tags?: string[];
  coverUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DiaryEntry {
  id: RecordId;
  title: string;
  content: string; // Markdown or plain text
  date: string;
  author?: string;
  mood?: string;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface PhotoItem {
  id: RecordId;
  url: string;
  storagePath?: string;
  caption?: string;
  takenAt?: string;
  location?: string;
  album?: string;
  createdAt: string;
}

export interface Anniversary {
  id: RecordId;
  title: string;
  date: string; // YYYY-MM-DD
  recurring: boolean;
  note?: string;
}

export interface WishlistItem {
  id: RecordId;
  title: string;
  completed: boolean;
  completedAt?: string;
  note?: string;
  createdAt: string;
}
