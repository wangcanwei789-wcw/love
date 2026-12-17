export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      anniversaries: {
        Row: {
          created_at: string;
          date: string;
          id: string;
          note: string | null;
          recurring: boolean;
          title: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          date: string;
          id?: string;
          note?: string | null;
          recurring?: boolean;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          id?: string;
          note?: string | null;
          recurring?: boolean;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      character_profiles: {
        Row: {
          avatar_config: NonNullable<Json>;
          character_slot: string;
          display_name: string;
          updated_at: string;
        };
        Insert: {
          avatar_config?: NonNullable<Json>;
          character_slot: string;
          display_name: string;
          updated_at?: string;
        };
        Update: {
          avatar_config?: NonNullable<Json>;
          character_slot?: string;
          display_name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          sender_name: string;
          sender_slot: string;
        };
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          sender_name: string;
          sender_slot: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          sender_name?: string;
          sender_slot?: string;
        };
        Relationships: [];
      };
      couple_members: {
        Row: {
          avatar_config: NonNullable<Json>;
          character_slot: string;
          created_at: string;
          display_name: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          avatar_config?: NonNullable<Json>;
          character_slot?: string;
          created_at?: string;
          display_name: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          avatar_config?: NonNullable<Json>;
          character_slot?: string;
          created_at?: string;
          display_name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      diary_entries: {
        Row: {
          author: string | null;
          content: string;
          created_at: string;
          date: string;
          id: string;
          mood: string | null;
          tags: string[];
          title: string;
          updated_at: string;
        };
        Insert: {
          author?: string | null;
          content: string;
          created_at?: string;
          date: string;
          id?: string;
          mood?: string | null;
          tags?: string[];
          title: string;
          updated_at?: string;
        };
        Update: {
          author?: string | null;
          content?: string;
          created_at?: string;
          date?: string;
          id?: string;
          mood?: string | null;
          tags?: string[];
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      photo_albums: {
        Row: {
          cover_url: string | null;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        Insert: {
          cover_url?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          cover_url?: string | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      photos: {
        Row: {
          album: string | null;
          album_id: string | null;
          caption: string | null;
          created_at: string;
          id: string;
          location: string | null;
          storage_path: string | null;
          taken_at: string | null;
          url: string;
        };
        Insert: {
          album?: string | null;
          album_id?: string | null;
          caption?: string | null;
          created_at?: string;
          id?: string;
          location?: string | null;
          storage_path?: string | null;
          taken_at?: string | null;
          url: string;
        };
        Update: {
          album?: string | null;
          album_id?: string | null;
          caption?: string | null;
          created_at?: string;
          id?: string;
          location?: string | null;
          storage_path?: string | null;
          taken_at?: string | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'photos_album_id_fkey';
            columns: ['album_id'];
            isOneToOne: false;
            referencedRelation: 'photo_albums';
            referencedColumns: ['id'];
          },
        ];
      };
      timeline_events: {
        Row: {
          cover_url: string | null;
          created_at: string;
          date: string;
          id: string;
          location: string | null;
          summary: string | null;
          tags: string[];
          title: string;
          updated_at: string;
        };
        Insert: {
          cover_url?: string | null;
          created_at?: string;
          date: string;
          id?: string;
          location?: string | null;
          summary?: string | null;
          tags?: string[];
          title: string;
          updated_at?: string;
        };
        Update: {
          cover_url?: string | null;
          created_at?: string;
          date?: string;
          id?: string;
          location?: string | null;
          summary?: string | null;
          tags?: string[];
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      wishlist_items: {
        Row: {
          completed: boolean;
          completed_at: string | null;
          created_at: string;
          id: string;
          note: string | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          completed?: boolean;
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          note?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          completed?: boolean;
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          note?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
