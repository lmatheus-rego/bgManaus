import type { SeatingPlayer } from "@/components/mesas/table-seating-diagram";
import type { GameTableSafe } from "@/types/database";

export interface HomeTableItem {
  table: GameTableSafe;
  hostName: string;
  hostUsername: string | null;
  hostAvatarUrl: string | null;
  hostAvatarPreset: string | null;
  approvedPlayers: SeatingPlayer[];
  approvedCount: number;
  pendingCount: number;
  games: Array<{
    id: string;
    title: string;
    cover_url: string | null;
  }>;
}

export interface HomeRankingPlayer {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  avatarPreset: string | null;
  neighborhood: string;
  totalPoints: number;
  wins: number;
  rankPosition: number;
}
