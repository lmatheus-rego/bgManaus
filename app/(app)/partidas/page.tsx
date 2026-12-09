import type { Metadata } from "next";
import {
  PartidasHub,
  type EnrichedPlaySession,
  type PartidaCommunityProfile,
  type PrefillMesaContext,
} from "@/components/partidas/partidas-hub";
import { GAME_TABLE_BASE_COLUMNS } from "@/lib/constants/manaus";
import { getCurrentUserAndProfile } from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";
import type { ActiveTimerPlayer } from "@/lib/utils/play-timer-storage";
import type { Game, PlaySession, PlaySessionPlayer } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Partidas & Cronômetro | Mesa Aberta Manaus",
  description:
    "Registre suas partidas de Board Games e RPG em Manaus, dê o play no cronômetro e acompanhe seu tempo jogado.",
};

interface PartidasPageProps {
  searchParams: Promise<{ mesa?: string }>;
}

interface SessionQueryRow extends PlaySession {
  game: Game | null;
  recorder: PartidaCommunityProfile | null;
  players: PlaySessionPlayer[] | null;
}

function normalizeSessions(rows: SessionQueryRow[]): EnrichedPlaySession[] {
  return rows.map((row) => ({
    ...row,
    game: row.game ?? null,
    recorder: row.recorder ?? null,
    players: Array.isArray(row.players) ? row.players : [],
  }));
}

export default async function PartidasPage({ searchParams }: PartidasPageProps) {
  const params = await searchParams;
  const mesaId = params.mesa?.trim() || null;

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    return (
      <PartidasHub
        currentUser={null}
        ludotecaGames={[]}
        communityProfiles={[]}
        mySessions={[]}
        communitySessions={[]}
      />
    );
  }

  const [{ user, profile }, supabase] = await Promise.all([
    getCurrentUserAndProfile(),
    createClient(),
  ]);

  const currentUserSummary: PartidaCommunityProfile | null = profile
    ? {
        id: profile.id,
        username: profile.username,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        neighborhood: profile.neighborhood,
      }
    : user
      ? {
          id: user.id,
          username: user.email?.split("@")[0] ?? "jogador",
          full_name: null,
          avatar_url: null,
          neighborhood: "Centro",
        }
      : null;

  const [ludotecaRes, profilesRes, mySessionsRes, communitySessionsRes] =
    await Promise.all([
      currentUserSummary
        ? supabase
            .from("user_games")
            .select("game:games(*)")
            .eq("user_id", currentUserSummary.id)
            .eq("is_owned", true)
            .limit(30)
        : Promise.resolve({ data: [] as Array<{ game: Game | null }> }),
      supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url, neighborhood")
        .order("created_at", { ascending: false })
        .limit(60),
      currentUserSummary
        ? supabase
            .from("play_sessions")
            .select(
              "*, game:games(*), recorder:profiles(id, username, full_name, avatar_url, neighborhood), players:play_session_players(*)"
            )
            .eq("recorded_by", currentUserSummary.id)
            .order("played_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] as SessionQueryRow[] }),
      supabase
        .from("play_sessions")
        .select(
          "*, game:games(*), recorder:profiles(id, username, full_name, avatar_url, neighborhood), players:play_session_players(*)"
        )
        .eq("is_public", true)
        .order("played_at", { ascending: false })
        .limit(30),
    ]);

  const ludotecaGames = (
    (ludotecaRes.data ?? []) as Array<{ game: Game | null }>
  )
    .map((item) => item.game)
    .filter((g): g is Game => g !== null);

  const communityProfiles = (profilesRes.data ??
    []) as PartidaCommunityProfile[];
  const mySessions = normalizeSessions(
    (mySessionsRes.data ?? []) as unknown as SessionQueryRow[]
  );
  const communitySessions = normalizeSessions(
    (communitySessionsRes.data ?? []) as unknown as SessionQueryRow[]
  );

  let prefillMesa: PrefillMesaContext | null = null;
  if (mesaId) {
    const [{ data: tableData }, { data: tableGames }, { data: tablePlayers }] =
      await Promise.all([
        supabase
          .from("game_tables")
          .select(GAME_TABLE_BASE_COLUMNS)
          .eq("id", mesaId)
          .maybeSingle(),
        supabase
          .from("table_games")
          .select("game:games(*)")
          .eq("table_id", mesaId)
          .limit(1),
        supabase
          .from("table_participants")
          .select(
            "user_id, profile:profiles(id, username, full_name, avatar_url, neighborhood)"
          )
          .eq("table_id", mesaId)
          .eq("status", "approved"),
      ]);

    if (tableData) {
      const hostRes = await supabase
        .from("profiles")
        .select("id, username, full_name")
        .eq("id", tableData.host_id)
        .maybeSingle();

      const prefillPlayers: ActiveTimerPlayer[] = [];
      if (hostRes.data) {
        prefillPlayers.push({
          id: `user-${hostRes.data.id}`,
          userId: hostRes.data.id,
          name: hostRes.data.full_name || hostRes.data.username,
          score: "",
          isWinner: false,
          isNewPlayer: false,
        });
      }

      for (const row of (tablePlayers ?? []) as unknown as Array<{
        user_id: string;
        profile: { id: string; username: string; full_name: string | null } | null;
      }>) {
        if (!row.profile || row.profile.id === hostRes.data?.id) continue;
        prefillPlayers.push({
          id: `user-${row.profile.id}`,
          userId: row.profile.id,
          name: row.profile.full_name || row.profile.username,
          score: "",
          isWinner: false,
          isNewPlayer: false,
        });
      }

      const firstGameRow = (
        (tableGames ?? []) as unknown as Array<{ game: Game | null }>
      )[0];

      prefillMesa = {
        tableId: tableData.id,
        tableTitle: tableData.title,
        neighborhood: tableData.neighborhood,
        game: firstGameRow?.game ?? null,
        players: prefillPlayers,
      };
    }
  }

  return (
    <PartidasHub
      currentUser={currentUserSummary}
      ludotecaGames={ludotecaGames}
      communityProfiles={communityProfiles}
      mySessions={mySessions}
      communitySessions={communitySessions}
      prefillMesa={prefillMesa}
    />
  );
}
