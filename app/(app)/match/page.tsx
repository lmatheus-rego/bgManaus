import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake, LogIn, UserPlus } from "lucide-react";
import { PlayerMatchHub } from "@/components/match/player-match-hub";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  GAME_TABLE_SAFE_COLUMNS,
  isTablePastOrExpired,
} from "@/lib/constants/manaus";
import {
  getCurrentUserAndProfile,
  getMyPrivateAddress,
} from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import {
  rankPlayerMatches,
  rankTableMatches,
  type MatchGameItem,
  type MatchPlayerInput,
  type MatchTableGame,
  type MatchTableInput,
} from "@/lib/utils/player-match";
import type { GameTableSafe, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Match de Jogadores & Mesas | Mesa Aberta Manaus",
  description:
    "Encontre jogadores e mesas abertas em Manaus com horários, temáticas, mecânicas e jogos compatíveis.",
};

interface UserGameMatchRow {
  user_id: string;
  is_owned: boolean;
  want_to_play: boolean;
  is_favorite: boolean;
  game: {
    id: string;
    title: string;
    cover_url: string | null;
    mechanics: string[] | null;
    weight: number | null;
  } | null;
}

interface TableGameMatchRow {
  table_id: string;
  game: {
    id: string;
    title: string;
    cover_url: string | null;
    mechanics: string[] | null;
    weight: number | null;
  } | null;
}

export default async function MatchPage() {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    return null;
  }

  const { user, profile } = await getCurrentUserAndProfile();

  if (!user || !profile) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <Card className="border-primary/30">
          <CardContent className="space-y-4 py-10 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-primary/35 bg-primary/15 text-primary">
              <HeartHandshake className="size-7" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Match de Jogadores &amp; Mesas
              </h1>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                Entre para encontrar mesas abertas e jogadores em Manaus com
                horários, mecânicas e jogos compatíveis com os seus.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <Link
                href="/login?redirect=/match"
                className={cn(buttonVariants({ size: "default" }), "gap-1.5")}
              >
                <LogIn className="size-4" />
                Entrar na Conta
              </Link>
              <Link
                href="/cadastro"
                className={cn(
                  buttonVariants({ variant: "outline", size: "default" }),
                  "gap-1.5"
                )}
              >
                <UserPlus className="size-4" />
                Criar Conta Gratuita
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const supabase = await createClient();

  const [defaultAddress, profilesRes, userGamesRes, openTablesWithTbdRes] =
    await Promise.all([
      getMyPrivateAddress(profile.id),
      supabase
        .from("profiles")
        .select("*")
        .neq("id", profile.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("user_games")
        .select(
          "user_id, is_owned, want_to_play, is_favorite, game:games(id, title, cover_url, mechanics, weight)"
        )
        .limit(3000),
      supabase
        .from("game_tables")
        .select(`${GAME_TABLE_SAFE_COLUMNS}, date_tbd, category, decide_on_spot`)
        .eq("status", "open")
        .neq("host_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40)
        .returns<GameTableSafe[]>(),
    ]);

  let openTables: GameTableSafe[] = [];
  if (!openTablesWithTbdRes.error && openTablesWithTbdRes.data) {
    openTables = openTablesWithTbdRes.data;
  } else {
    const fallbackTablesRes = await supabase
      .from("game_tables")
      .select(`${GAME_TABLE_SAFE_COLUMNS}, category, decide_on_spot`)
      .eq("status", "open")
      .neq("host_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(40)
      .returns<GameTableSafe[]>();
    openTables = fallbackTablesRes.data ?? [];
  }

  openTables = openTables.filter((t) => !isTablePastOrExpired(t));

  const profileById = new Map<string, Profile>(
    ((profilesRes.data ?? []) as Profile[]).map((p) => [p.id, p])
  );

  const openTableIds = openTables.map((t) => t.id);
  const [tableGamesRes, tableParticipantsRes] =
    openTableIds.length > 0
      ? await Promise.all([
          supabase
            .from("table_games")
            .select(
              "table_id, game:games(id, title, cover_url, mechanics, weight)"
            )
            .in("table_id", openTableIds),
          supabase
            .from("table_participants")
            .select("table_id")
            .in("table_id", openTableIds)
            .eq("status", "approved"),
        ])
      : [{ data: [] }, { data: [] }];

  const gamesByTable = new Map<string, MatchTableGame[]>();
  for (const row of (tableGamesRes.data ?? []) as unknown as TableGameMatchRow[]) {
    if (!row.game) continue;
    const list = gamesByTable.get(row.table_id) ?? [];
    list.push({
      id: row.game.id,
      title: row.game.title,
      coverUrl: row.game.cover_url,
      mechanics: row.game.mechanics ?? [],
      weight: row.game.weight ?? null,
    });
    gamesByTable.set(row.table_id, list);
  }

  const approvedCountByTable = new Map<string, number>();
  for (const row of (tableParticipantsRes.data ?? []) as Array<{
    table_id: string;
  }>) {
    approvedCountByTable.set(
      row.table_id,
      (approvedCountByTable.get(row.table_id) ?? 0) + 1
    );
  }

  const gamesByUser = new Map<string, MatchGameItem[]>();
  for (const row of (userGamesRes.data ?? []) as unknown as UserGameMatchRow[]) {
    if (!row.game) continue;
    const list = gamesByUser.get(row.user_id) ?? [];
    list.push({
      gameId: row.game.id,
      title: row.game.title,
      coverUrl: row.game.cover_url,
      mechanics: row.game.mechanics ?? [],
      weight: row.game.weight ?? null,
      isOwned: row.is_owned,
      wantToPlay: row.want_to_play,
      isFavorite: row.is_favorite,
    });
    gamesByUser.set(row.user_id, list);
  }

  const currentUserInput: MatchPlayerInput = {
    profile,
    games: gamesByUser.get(profile.id) ?? [],
  };

  const candidatesInput: MatchPlayerInput[] = (
    (profilesRes.data ?? []) as Profile[]
  ).map((candProfile) => ({
    profile: candProfile,
    games: gamesByUser.get(candProfile.id) ?? [],
  }));

  const openTablesInput: MatchTableInput[] = openTables.map((table) => {
    const host = profileById.get(table.host_id);
    const approvedCount = approvedCountByTable.get(table.id) ?? 0;
    return {
      table,
      hostName: host?.username ? `@${host.username}` : "Anfitrião",
      hostUsername: host?.username ?? null,
      hostAvatarUrl: host?.avatar_url ?? null,
      hostAvatarPreset: host?.avatar_preset ?? null,
      occupiedSeats: 1 + approvedCount,
      games: gamesByTable.get(table.id) ?? [],
    };
  });

  const rankedMatches = rankPlayerMatches(currentUserInput, candidatesInput);
  const rankedTableMatches = rankTableMatches(currentUserInput, openTablesInput);

  return (
    <PlayerMatchHub
      currentUser={currentUserInput}
      defaultAddress={defaultAddress}
      matches={rankedMatches}
      tableMatches={rankedTableMatches}
    />
  );
}
