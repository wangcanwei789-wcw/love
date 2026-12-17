export type RecordId = string;

export type CharacterSlot = 'p1' | 'p2';

export interface CharacterAppearance {
  /** SDV 农夫骨架：male (farmer_base) / female (farmer_girl_base) */
  body: 'male' | 'female';
  /** 发型预设序号（对应 hairstyles.png 精选星露谷发型表） */
  hairStyle: number;
  /** 染发十六进制色值 */
  hairColor: string;
  /** 上衣预设序号（对应 shirts.png 格号） */
  shirtId: number;
  /** 下装款式序号（对应 pants.png：长裤/短裤/长裙/百褶裙等，默认 0） */
  pantsStyle?: number;
  /** 裤子/裙子染色十六进制色值 */
  pantsColor: string;
  /** 帽子/头饰预设序号（对应 hats.png，0 为无头饰） */
  hatId?: number;
}

export interface CharacterProfile {
  slot: CharacterSlot;
  displayName: string;
  avatar: CharacterAppearance;
  updatedAt?: string;
}

export interface CoupleMember {
  userId: string;
  slot: CharacterSlot;
  displayName: string;
  avatar: CharacterAppearance;
  createdAt: string;
  updatedAt?: string;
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

export interface PhotoAlbum {
  id: RecordId;
  name: string;
  description?: string;
  coverUrl?: string;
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
  /** 所属照片集 ID；为空或 null 表示位于总目录 */
  albumId?: RecordId | null;
  /** 兼容展示用的照片集名称 */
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

export interface ChatMessage {
  id: RecordId;
  senderSlot: CharacterSlot;
  senderName: string;
  content: string;
  createdAt: string;
}
