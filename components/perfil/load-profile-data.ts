import { createClient } from "@/lib/supabase/server";
import type { Team } from "@/types/database";
import type {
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
}> {
  const currentYear = new Date().getFullYear();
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
    };
  }

  try {
    const supabase = await createClient();

    const [gamesRes, teamsRes, rankingRes] = await Promise.all([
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

    return {
      userGames,
      teams,
      annualRanking,
      currentYear,
    };
  } catch {
    return {
      userGames: [],
      teams: [],
      annualRanking: null,
      currentYear,
    };
  }
}
