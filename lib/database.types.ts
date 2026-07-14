// Hand-written to match supabase/migrations/0001_init.sql.
// Once you have a live Supabase project, regenerate with:
//   npx supabase gen types typescript --project-id <id> > lib/database.types.ts

export type FriendshipStatus = 'pending' | 'accepted' | 'declined';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          streak_count: number;
          last_post_date: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          avatar_url?: string | null;
        };
        Update: {
          username?: string;
          display_name?: string | null;
          avatar_url?: string | null;
        };
        Relationships: [];
      };
      posts: {
        Row: {
          id: string;
          user_id: string;
          video_url: string;
          thumbnail_url: string | null;
          caption: string | null;
          subject_tag: string | null;
          duration_seconds: number | null;
          playback_rate: number;
          posted_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          video_url: string;
          thumbnail_url?: string | null;
          caption?: string | null;
          subject_tag?: string | null;
          duration_seconds?: number | null;
          playback_rate?: number;
          posted_at?: string;
        };
        Update: {
          caption?: string | null;
          subject_tag?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'posts_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      friendships: {
        Row: {
          id: string;
          requester_id: string;
          addressee_id: string;
          status: FriendshipStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          requester_id: string;
          addressee_id: string;
          status?: FriendshipStatus;
        };
        Update: {
          status?: FriendshipStatus;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_requester_id_fkey';
            columns: ['requester_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_addressee_id_fkey';
            columns: ['addressee_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      reactions: {
        Row: {
          id: string;
          post_id: string;
          reactor_id: string;
          reaction_image_url: string;
          emoji: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          reactor_id: string;
          reaction_image_url: string;
          emoji?: string | null;
        };
        Update: {
          emoji?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'reactions_post_id_fkey';
            columns: ['post_id'];
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reactions_reactor_id_fkey';
            columns: ['reactor_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Post = Database['public']['Tables']['posts']['Row'];
export type Friendship = Database['public']['Tables']['friendships']['Row'];
export type Reaction = Database['public']['Tables']['reactions']['Row'];

export type PostWithAuthor = Post & { author: Profile };
export type ReactionWithReactor = Reaction & { reactor: Profile };
