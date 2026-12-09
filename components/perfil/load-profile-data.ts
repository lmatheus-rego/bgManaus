import { createClient } from "@/lib/supabase/server";
import type { Team } from "@/types/database";
import type {
  ProfilePlayStats,
  ProfileRankingInfo,
  ProfileTeamInfo,
  UserGameWithGame,
} from "./types";

interface TeamMemberJoinRow {
  id: string;
  joined_at: string;
  team: Team | null;
}

export async function loadProfileDetails(profileId: string): Promise<{
  userGames: UserGameWithGame[];
  teams: ProfileTeamInfo[];
  annualRanking: ProfileRankingInfo | null;
  currentYear: number;
  playStats: ProfilePlayStats;
}> {
  const currentYear = new Date().getFullYear();
  const emptyStats: ProfilePlayStats = {
    totalPlays: 0,
    totalSeconds: 0,
    distinctGames: 0,
    wins: 0,
  };
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    return {
      userGames: [],
      teams: [],
      annualRanking: null,
      currentYear,
      playStats: emptyStats,
    };
  }

  try {
    const supabase = await createClient();

    const [gamesRes, teamsRes, rankingRes, playsRes] = await Promise.all([
      supabase
        .from("user_games")
        .select("*, game:games(*)")
        .eq("user_id", profileId)
        .order("updated_at", { ascending: false }),
      supabase
        .from("team_members")
        .select("id, joined_at, team:teams(*)")
        .eq("user_id", profileId)
        .order("joined_at", { ascending: true }),
      supabase
        .from("v_annual_individual_ranking")
        .select(
          "year, rank_position, total_points, wins, competitions_played, months_participated"
        )
        .eq("user_id", profileId)
        .eq("year", currentYear)
        .maybeSingle(),
      supabase
        .from("play_sessions")
        .select(
          "id, game_id, duration_seconds, is_cooperative, coop_won, players:play_session_players(user_id, is_winner)"
        )
        .eq("recorded_by", profileId)
        .limit(200),
    ]);

    const userGames = ((gamesRes.data ?? []) as UserGameWithGame[]).filter(
      (item) => item.game !== null
    );

    const teams: ProfileTeamInfo[] = (
      (teamsRes.data ?? []) as TeamMemberJoinRow[]
    )
      .filter((row): row is TeamMemberJoinRow & { team: Team } =>
        Boolean(row.team)
      )
      .map((row) => ({
        id: row.id,
        team: row.team,
        joinedAt: row.joined_at,
      }));

    const annualRanking = rankingRes.data
      ? {
          year: rankingRes.data.year,
          rank_position: rankingRes.data.rank_position,
          total_points: rankingRes.data.total_points,
          wins: rankingRes.data.wins,
          competitions_played: rankingRes.data.competitions_played,
          months_participated: rankingRes.data.months_participated,
        }
      : null;

    const playRows = (playsRes.data ?? []) as Array<{
      id: string;
      game_id: string;
      duration_seconds: number;
      is_cooperative: boolean;
      coop_won: boolean | null;
      players: Array<{ user_id: string | null; is_winner: boolean }> | null;
    }>;

    const playStats: ProfilePlayStats = {
      totalPlays: playRows.length,
      totalSeconds: playRows.reduce(
        (sum, row) => sum + Math.max(0, row.duration_seconds ?? 0),
        0
      ),
      distinctGames: new Set(playRows.map((row) => row.game_id)).size,
      wins: playRows.filter((row) => {
        if (row.is_cooperative) return Boolean(row.coop_won);
        return (row.players ?? []).some(
          (p) => p.user_id === profileId && p.is_winner
        );
      }).length,
    };

    return {
      userGames,
      teams,
      annualRanking,
      currentYear,
      playStats,
    };
  } catch {
    return {
      userGames: [],
      teams: [],
      annualRanking: null,
      currentYear,
      playStats: emptyStats,
    };
  }
}
