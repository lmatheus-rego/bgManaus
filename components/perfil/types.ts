import type { Game, Profile, Team, UserGame } from "@/types/database";

export interface UserGameWithGame extends UserGame {
  game: Game | null;
}

export interface ProfileTeamInfo {
  id: string;
  team: Team;
  joinedAt: string;
}

export interface ProfileRankingInfo {
  year: number;
  rank_position: number;
  total_points: number;
  wins: number;
  competitions_played: number;
  months_participated: number;
}

export interface ProfilePlayStats {
  totalPlays: number;
  totalSeconds: number;
  distinctGames: number;
  wins: number;
}

export interface ProfileAggregateData {
  profile: Profile;
  userGames: UserGameWithGame[];
  teams: ProfileTeamInfo[];
  annualRanking: ProfileRankingInfo | null;
  currentYear: number;
  playStats: ProfilePlayStats;
}
