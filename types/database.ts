export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "player" | "organizer" | "admin";
export type GameSource = "ludopedia" | "bgdb" | "manual";
export type ListingType = "none" | "sale" | "trade" | "both";
export type TableDifficulty = "light" | "medium" | "heavy";
export type TableStatus = "open" | "full" | "cancelled" | "finished";
export type TableCategory = "boardgame" | "rpg" | "both";
export type AddressVisibility = "public" | "approved" | "neighborhood_only";
export type ParticipantStatus = "pending" | "approved" | "rejected";
export type CompetitionType = "individual" | "team";
export type CompetitionStatus = "upcoming" | "active" | "finished";
export type VenueService = "venda" | "aluguel" | "jogatina" | "rpg";
export type VenueStatus = "pending" | "approved" | "rejected";
export type NotificationType =
  | "table_join_request"
  | "bazar_message"
  | "table_approved"
  | "new_table"
  | "new_bazar_item"
  | "system";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          full_name: string | null;
          avatar_url: string | null;
          avatar_preset: string | null;
          neighborhood: string;
          bio: string | null;
          boardgame_story: string | null;
          hobby_time: string | null;
          favorite_mechanics: string[];
          favorite_styles: string[];
          availability_days: string[];
          availability_periods: string[];
          availability_notes: string | null;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          full_name?: string | null;
          avatar_url?: string | null;
          avatar_preset?: string | null;
          neighborhood?: string;
          bio?: string | null;
          boardgame_story?: string | null;
          hobby_time?: string | null;
          favorite_mechanics?: string[];
          favorite_styles?: string[];
          availability_days?: string[];
          availability_periods?: string[];
          availability_notes?: string | null;
          role?: UserRole;
          created_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          avatar_preset?: string | null;
          neighborhood?: string;
          bio?: string | null;
          boardgame_story?: string | null;
          hobby_time?: string | null;
          favorite_mechanics?: string[];
          favorite_styles?: string[];
          availability_days?: string[];
          availability_periods?: string[];
          availability_notes?: string | null;
          role?: UserRole;
          created_at?: string;
        };
        Relationships: [];
      };
      profile_private_data: {
        Row: {
          user_id: string;
          default_address: string | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          default_address?: string | null;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          default_address?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_private_data_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      games: {
        Row: {
          id: string;
          external_id: string | null;
          source: GameSource;
          title: string;
          original_title: string | null;
          cover_url: string | null;
          weight: number | null;
          playtime_minutes: number | null;
          min_players: number | null;
          max_players: number | null;
          mechanics: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          external_id?: string | null;
          source: GameSource;
          title: string;
          original_title?: string | null;
          cover_url?: string | null;
          weight?: number | null;
          playtime_minutes?: number | null;
          min_players?: number | null;
          max_players?: number | null;
          mechanics?: string[];
          created_at?: string;
        };
        Update: {
          id?: string;
          external_id?: string | null;
          source?: GameSource;
          title?: string;
          original_title?: string | null;
          cover_url?: string | null;
          weight?: number | null;
          playtime_minutes?: number | null;
          min_players?: number | null;
          max_players?: number | null;
          mechanics?: string[];
          created_at?: string;
        };
        Relationships: [];
      };
      user_games: {
        Row: {
          id: string;
          user_id: string;
          game_id: string;
          is_owned: boolean;
          is_favorite: boolean;
          want_to_play: boolean;
          listing_type: ListingType;
          price: number | null;
          condition: string | null;
          description: string | null;
          photos: string[];
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          game_id: string;
          is_owned?: boolean;
          is_favorite?: boolean;
          want_to_play?: boolean;
          listing_type?: ListingType;
          price?: number | null;
          condition?: string | null;
          description?: string | null;
          photos?: string[];
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          game_id?: string;
          is_owned?: boolean;
          is_favorite?: boolean;
          want_to_play?: boolean;
          listing_type?: ListingType;
          price?: number | null;
          condition?: string | null;
          description?: string | null;
          photos?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_games_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_games_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      game_tables: {
        Row: {
          id: string;
          host_id: string;
          title: string;
          description: string | null;
          scheduled_at: string;
          estimated_duration_minutes: number | null;
          max_players: number;
          difficulty: TableDifficulty;
          neighborhood: string;
          full_address: string | null;
          address_visibility: AddressVisibility;
          public_address: string | null;
          latitude: number | null;
          longitude: number | null;
          category?: TableCategory;
          decide_on_spot?: boolean;
          status: TableStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          host_id: string;
          title: string;
          description?: string | null;
          scheduled_at: string;
          estimated_duration_minutes?: number | null;
          max_players: number;
          difficulty: TableDifficulty;
          neighborhood: string;
          full_address?: string | null;
          address_visibility?: AddressVisibility;
          public_address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          category?: TableCategory;
          decide_on_spot?: boolean;
          status?: TableStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          host_id?: string;
          title?: string;
          description?: string | null;
          scheduled_at?: string;
          estimated_duration_minutes?: number | null;
          max_players?: number;
          difficulty?: TableDifficulty;
          neighborhood?: string;
          full_address?: string | null;
          address_visibility?: AddressVisibility;
          public_address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          category?: TableCategory;
          decide_on_spot?: boolean;
          status?: TableStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_tables_host_id_fkey";
            columns: ["host_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      table_games: {
        Row: {
          id: string;
          table_id: string;
          game_id: string;
        };
        Insert: {
          id?: string;
          table_id: string;
          game_id: string;
        };
        Update: {
          id?: string;
          table_id?: string;
          game_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "table_games_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "game_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "table_games_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
        ];
      };
      table_participants: {
        Row: {
          id: string;
          table_id: string;
          user_id: string;
          status: ParticipantStatus;
          message: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          table_id: string;
          user_id: string;
          status?: ParticipantStatus;
          message?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          table_id?: string;
          user_id?: string;
          status?: ParticipantStatus;
          message?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "table_participants_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "game_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "table_participants_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          sender_id: string;
          recipient_id: string | null;
          table_id: string | null;
          user_game_id: string | null;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          sender_id: string;
          recipient_id?: string | null;
          table_id?: string | null;
          user_game_id?: string | null;
          content: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          sender_id?: string;
          recipient_id?: string | null;
          table_id?: string | null;
          user_game_id?: string | null;
          content?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "game_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_user_game_id_fkey";
            columns: ["user_game_id"];
            isOneToOne: false;
            referencedRelation: "user_games";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          avatar_url: string | null;
          captain_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          avatar_url?: string | null;
          captain_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          avatar_url?: string | null;
          captain_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "teams_captain_id_fkey";
            columns: ["captain_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      team_members: {
        Row: {
          id: string;
          team_id: string;
          user_id: string;
          joined_at: string;
        };
        Insert: {
          id?: string;
          team_id: string;
          user_id: string;
          joined_at?: string;
        };
        Update: {
          id?: string;
          team_id?: string;
          user_id?: string;
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "team_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      competitions: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          competition_type: CompetitionType;
          month: number;
          year: number;
          game_id: string | null;
          status: CompetitionStatus;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          competition_type: CompetitionType;
          month: number;
          year: number;
          game_id?: string | null;
          status?: CompetitionStatus;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          competition_type?: CompetitionType;
          month?: number;
          year?: number;
          game_id?: string | null;
          status?: CompetitionStatus;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "competitions_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competitions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ranking_points: {
        Row: {
          id: string;
          competition_id: string;
          user_id: string | null;
          team_id: string | null;
          points: number;
          placement: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          competition_id: string;
          user_id?: string | null;
          team_id?: string | null;
          points: number;
          placement?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          competition_id?: string;
          user_id?: string | null;
          team_id?: string | null;
          points?: number;
          placement?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ranking_points_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "competitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ranking_points_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ranking_points_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      events: {
        Row: {
          id: string;
          organizer_id: string;
          title: string;
          description: string;
          event_date: string;
          venue_name: string;
          neighborhood: string;
          address: string;
          banner_url: string | null;
          external_link: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organizer_id: string;
          title: string;
          description: string;
          event_date: string;
          venue_name: string;
          neighborhood: string;
          address: string;
          banner_url?: string | null;
          external_link?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organizer_id?: string;
          title?: string;
          description?: string;
          event_date?: string;
          venue_name?: string;
          neighborhood?: string;
          address?: string;
          banner_url?: string | null;
          external_link?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "events_organizer_id_fkey";
            columns: ["organizer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      venues: {
        Row: {
          id: string;
          name: string;
          description: string;
          services: string[];
          neighborhood: string;
          address: string;
          latitude: number | null;
          longitude: number | null;
          opening_hours: string | null;
          phone_whatsapp: string | null;
          instagram_url: string | null;
          website_url: string | null;
          image_url: string | null;
          status: VenueStatus;
          submitted_by: string | null;
          approved_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description: string;
          services?: string[];
          neighborhood: string;
          address: string;
          latitude?: number | null;
          longitude?: number | null;
          opening_hours?: string | null;
          phone_whatsapp?: string | null;
          instagram_url?: string | null;
          website_url?: string | null;
          image_url?: string | null;
          status?: VenueStatus;
          submitted_by?: string | null;
          approved_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string;
          services?: string[];
          neighborhood?: string;
          address?: string;
          latitude?: number | null;
          longitude?: number | null;
          opening_hours?: string | null;
          phone_whatsapp?: string | null;
          instagram_url?: string | null;
          website_url?: string | null;
          image_url?: string | null;
          status?: VenueStatus;
          submitted_by?: string | null;
          approved_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "venues_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "venues_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: NotificationType;
          title: string;
          body: string;
          link: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: NotificationType;
          title: string;
          body: string;
          link: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: NotificationType;
          title?: string;
          body?: string;
          link?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      play_sessions: {
        Row: {
          id: string;
          recorded_by: string;
          game_id: string;
          table_id: string | null;
          played_at: string;
          started_at: string | null;
          ended_at: string | null;
          duration_seconds: number;
          neighborhood: string | null;
          location_name: string | null;
          is_cooperative: boolean;
          coop_won: boolean | null;
          rating: number | null;
          notes: string | null;
          is_public: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          recorded_by: string;
          game_id: string;
          table_id?: string | null;
          played_at?: string;
          started_at?: string | null;
          ended_at?: string | null;
          duration_seconds?: number;
          neighborhood?: string | null;
          location_name?: string | null;
          is_cooperative?: boolean;
          coop_won?: boolean | null;
          rating?: number | null;
          notes?: string | null;
          is_public?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          recorded_by?: string;
          game_id?: string;
          table_id?: string | null;
          played_at?: string;
          started_at?: string | null;
          ended_at?: string | null;
          duration_seconds?: number;
          neighborhood?: string | null;
          location_name?: string | null;
          is_cooperative?: boolean;
          coop_won?: boolean | null;
          rating?: number | null;
          notes?: string | null;
          is_public?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "play_sessions_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "play_sessions_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "play_sessions_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "game_tables";
            referencedColumns: ["id"];
          },
        ];
      };
      play_session_players: {
        Row: {
          id: string;
          session_id: string;
          user_id: string | null;
          player_name: string;
          score: number | null;
          is_winner: boolean;
          is_new_player: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id?: string | null;
          player_name: string;
          score?: number | null;
          is_winner?: boolean;
          is_new_player?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          user_id?: string | null;
          player_name?: string;
          score?: number | null;
          is_winner?: boolean;
          is_new_player?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "play_session_players_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "play_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "play_session_players_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_ludopedia_connections: {
        Row: {
          user_id: string;
          ludopedia_user_id: string | null;
          ludopedia_username: string | null;
          access_token: string;
          connected_at: string;
          last_synced_at: string | null;
        };
        Insert: {
          user_id: string;
          ludopedia_user_id?: string | null;
          ludopedia_username?: string | null;
          access_token: string;
          connected_at?: string;
          last_synced_at?: string | null;
        };
        Update: {
          user_id?: string;
          ludopedia_user_id?: string | null;
          ludopedia_username?: string | null;
          access_token?: string;
          connected_at?: string;
          last_synced_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "user_ludopedia_connections_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_monthly_individual_ranking: {
        Row: {
          year: number;
          month: number;
          user_id: string;
          username: string;
          full_name: string | null;
          avatar_url: string | null;
          neighborhood: string;
          total_points: number;
          competitions_played: number;
          wins: number;
          rank_position: number;
        };
        Relationships: [];
      };
      v_monthly_team_ranking: {
        Row: {
          year: number;
          month: number;
          team_id: string;
          team_name: string;
          avatar_url: string | null;
          total_points: number;
          competitions_played: number;
          wins: number;
          rank_position: number;
        };
        Relationships: [];
      };
      v_annual_individual_ranking: {
        Row: {
          year: number;
          user_id: string;
          username: string;
          full_name: string | null;
          avatar_url: string | null;
          neighborhood: string;
          total_points: number;
          competitions_played: number;
          months_participated: number;
          wins: number;
          rank_position: number;
        };
        Relationships: [];
      };
      v_annual_team_ranking: {
        Row: {
          year: number;
          team_id: string;
          team_name: string;
          avatar_url: string | null;
          total_points: number;
          competitions_played: number;
          months_participated: number;
          wins: number;
          rank_position: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      get_table_address: {
        Args: {
          p_table_id: string;
        };
        Returns: string | null;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type ProfilePrivateData =
  Database["public"]["Tables"]["profile_private_data"]["Row"];
export type Game = Database["public"]["Tables"]["games"]["Row"];
export type UserGame = Database["public"]["Tables"]["user_games"]["Row"];
export type GameTableSafe = Omit<
  Database["public"]["Tables"]["game_tables"]["Row"],
  "full_address"
>;
export type TableGame = Database["public"]["Tables"]["table_games"]["Row"];
export type TableParticipant =
  Database["public"]["Tables"]["table_participants"]["Row"];
export type Message = Database["public"]["Tables"]["messages"]["Row"];
export type Team = Database["public"]["Tables"]["teams"]["Row"];
export type TeamMember = Database["public"]["Tables"]["team_members"]["Row"];
export type Competition = Database["public"]["Tables"]["competitions"]["Row"];
export type RankingPoint = Database["public"]["Tables"]["ranking_points"]["Row"];
export type CommunityEvent = Database["public"]["Tables"]["events"]["Row"];
export type Venue = Database["public"]["Tables"]["venues"]["Row"];
export type NotificationItem =
  Database["public"]["Tables"]["notifications"]["Row"];
export type PlaySession = Database["public"]["Tables"]["play_sessions"]["Row"];
export type PlaySessionPlayer =
  Database["public"]["Tables"]["play_session_players"]["Row"];
export type UserLudopediaConnection =
  Database["public"]["Tables"]["user_ludopedia_connections"]["Row"];

export type MonthlyIndividualRanking =
  Database["public"]["Views"]["v_monthly_individual_ranking"]["Row"];
export type MonthlyTeamRanking =
  Database["public"]["Views"]["v_monthly_team_ranking"]["Row"];
export type AnnualIndividualRanking =
  Database["public"]["Views"]["v_annual_individual_ranking"]["Row"];
export type AnnualTeamRanking =
  Database["public"]["Views"]["v_annual_team_ranking"]["Row"];

export type ActionResult<T = void> =
  | (T extends void
      ? { success: true; data?: undefined }
      : { success: true; data: T })
  | { success: false; error: string };
