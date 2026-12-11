import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake, LogIn, UserPlus } from "lucide-react";
import { PlayerMatchHub } from "@/components/match/player-match-hub";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getCurrentUserAndProfile,
  getMyPrivateAddress,
} from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";
import {
  rankPlayerMatches,
  type MatchGameItem,
  type MatchPlayerInput,
} from "@/lib/utils/player-match";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Match de Jogadores | Mesa Aberta Manaus",
  description:
    "Encontre jogadores em Manaus com horários, dias disponíveis, temáticas, mecânicas e jogos em comum.",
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
                Match de Jogadores em Manaus
              </h1>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                Entre na sua conta para descobrir quem em Manaus tem os mesmos
                horários disponíveis, curte as mesmas temáticas/mecânicas ou tem
                os jogos que você quer jogar na mesa!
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

  const [defaultAddress, profilesRes, userGamesRes] = await Promise.all([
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
        "user_id, is_owned, want_to_play, is_favorite, game:games(id, title, cover_url)"
      )
      .limit(3000),
  ]);

  const gamesByUser = new Map<string, MatchGameItem[]>();
  for (const row of (userGamesRes.data ?? []) as unknown as UserGameMatchRow[]) {
    if (!row.game) continue;
    const list = gamesByUser.get(row.user_id) ?? [];
    list.push({
      gameId: row.game.id,
      title: row.game.title,
      coverUrl: row.game.cover_url,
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

  const rankedMatches = rankPlayerMatches(currentUserInput, candidatesInput);

  return (
    <PlayerMatchHub
      currentUser={currentUserInput}
      defaultAddress={defaultAddress}
      matches={rankedMatches}
    />
  );
}
