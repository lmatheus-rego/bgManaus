import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type {
  AnnualIndividualRanking,
  AnnualTeamRanking,
  MonthlyIndividualRanking,
  MonthlyTeamRanking,
} from "@/types/database";
import {
  RankingView,
  type CompetitionWithGame,
} from "@/components/ranking/ranking-view";
import type { TeamWithMembers } from "@/components/ranking/teams-dialog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ranking Oficial LABG",
  description:
    "Ranking Oficial da LABG (Liga Amazonense de Board Game) em Manaus/AM: etapas mensais e classificação geral da temporada anual.",
};

interface RankingPageProps {
  searchParams: Promise<{
    mes?: string;
    ano?: string;
  }>;
}

export default async function RankingPage({ searchParams }: RankingPageProps) {
  const params = await searchParams;
  const now = new Date();
  const defaultMonth = now.getMonth() + 1;
  const defaultYear = now.getFullYear();

  const parsedMonth = Number(params.mes);
  const selectedMonth =
    Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : defaultMonth;

  const parsedYear = Number(params.ano);
  const selectedYear =
    Number.isInteger(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100
      ? parsedYear
      : defaultYear;

  const yearSet = new Set<number>([
    defaultYear - 1,
    defaultYear,
    defaultYear + 1,
    selectedYear,
  ]);
  const availableYears = Array.from(yearSet)
    .filter((y) => y >= 2020 && y <= 2100)
    .sort((a, b) => b - a);

  let monthlyIndividual: MonthlyIndividualRanking[] = [];
  let monthlyTeam: MonthlyTeamRanking[] = [];
  let annualIndividual: AnnualIndividualRanking[] = [];
  let annualTeam: AnnualTeamRanking[] = [];
  let competitions: CompetitionWithGame[] = [];
  let teams: TeamWithMembers[] = [];
  let currentUserId: string | null = null;
  let isStaff = false;

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (hasSupabaseEnv) {
    try {
      const supabase = await createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      currentUserId = user?.id ?? null;

      const [
        profileRes,
        monthlyIndRes,
        monthlyTeamRes,
        annualIndRes,
        annualTeamRes,
        competitionsRes,
        teamsRes,
      ] = await Promise.all([
        user
          ? supabase
              .from("profiles")
              .select("id, role")
              .eq("id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("v_monthly_individual_ranking")
          .select("*")
          .eq("year", selectedYear)
          .eq("month", selectedMonth)
          .order("rank_position", { ascending: true }),
        supabase
          .from("v_monthly_team_ranking")
          .select("*")
          .eq("year", selectedYear)
          .eq("month", selectedMonth)
          .order("rank_position", { ascending: true }),
        supabase
          .from("v_annual_individual_ranking")
          .select("*")
          .eq("year", selectedYear)
          .order("rank_position", { ascending: true }),
        supabase
          .from("v_annual_team_ranking")
          .select("*")
          .eq("year", selectedYear)
          .order("rank_position", { ascending: true }),
        supabase
          .from("competitions")
          .select("*, game:games(id, title, cover_url)")
          .eq("year", selectedYear)
          .eq("month", selectedMonth)
          .order("created_at", { ascending: false }),
        supabase
          .from("teams")
          .select(
            "*, captain:profiles!teams_captain_id_fkey(id, username, full_name, avatar_url, avatar_preset, neighborhood), team_members(id, user_id, joined_at, profile:profiles(id, username, full_name, avatar_url, avatar_preset, neighborhood))"
          )
          .order("created_at", { ascending: false }),
      ]);

      isStaff =
        profileRes.data?.role === "admin" ||
        profileRes.data?.role === "organizer";
      monthlyIndividual = monthlyIndRes.data ?? [];
      monthlyTeam = monthlyTeamRes.data ?? [];
      annualIndividual = annualIndRes.data ?? [];
      annualTeam = annualTeamRes.data ?? [];
      competitions = (competitionsRes.data ?? []) as CompetitionWithGame[];
      teams = (teamsRes.data ?? []) as TeamWithMembers[];
    } catch {
      // Degradação graciosa se não houver conexão válida
    }
  }

  return (
    <RankingView
      selectedMonth={selectedMonth}
      selectedYear={selectedYear}
      availableYears={availableYears}
      monthlyIndividual={monthlyIndividual}
      monthlyTeam={monthlyTeam}
      annualIndividual={annualIndividual}
      annualTeam={annualTeam}
      competitions={competitions}
      teams={teams}
      currentUserId={currentUserId}
      isStaff={isStaff}
    />
  );
}
