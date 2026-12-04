"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Crown, Trophy } from "lucide-react";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { HomeRankingPlayer } from "./types";

interface HomeRankingCardProps {
  monthlyTop5: HomeRankingPlayer[];
  annualTop5: HomeRankingPlayer[];
  currentMonthLabel: string;
  currentYear: number;
}

function getRankBadgeClass(position: number): string {
  if (position === 1) {
    return "bg-amber-500 text-stone-950 ring-2 ring-amber-400/30";
  }
  if (position === 2) {
    return "bg-zinc-300 text-zinc-950";
  }
  if (position === 3) {
    return "bg-amber-700/80 text-amber-100";
  }
  return "border border-border bg-muted text-muted-foreground";
}

export function HomeRankingCard({
  monthlyTop5,
  annualTop5,
  currentMonthLabel,
  currentYear,
}: HomeRankingCardProps) {
  const [period, setPeriod] = useState<"monthly" | "annual">("monthly");
  const activeEntries = period === "monthly" ? monthlyTop5 : annualTop5;

  return (
    <Card className="border-amber-500/25">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <Badge
              variant="outline"
              className="border-amber-500/40 bg-amber-500/15 text-[10px] font-bold tracking-wide text-amber-700 dark:text-amber-300 uppercase"
            >
              LABG • Liga Amazonense
            </Badge>
            <CardTitle className="flex items-center gap-2 text-base font-bold">
              <Trophy className="size-4 text-amber-400" />
              Ranking Oficial LABG
            </CardTitle>
          </div>
          <Link
            href="/ranking"
            className={cn(
              buttonVariants({ variant: "ghost", size: "xs" }),
              "gap-1 text-primary"
            )}
          >
            Completo
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {/* Alternância Mensal vs Anual */}
        <div className="grid grid-cols-2 rounded-lg border border-border bg-muted/60 p-1">
          <button
            type="button"
            onClick={() => setPeriod("monthly")}
            className={cn(
              "rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
              period === "monthly"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Mensal ({currentMonthLabel})
          </button>
          <button
            type="button"
            onClick={() => setPeriod("annual")}
            className={cn(
              "rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
              period === "annual"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Anual ({currentYear})
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-2 pt-0">
        {activeEntries.length > 0 ? (
          activeEntries.map((player) => (
            <Link
              key={`${period}-${player.userId}`}
              href={`/perfil/${player.username}`}
              className="flex items-center justify-between gap-2.5 rounded-lg border border-border/80 bg-muted/30 px-2.5 py-2 transition-colors hover:border-primary/40 hover:bg-muted/60"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                    getRankBadgeClass(player.rankPosition)
                  )}
                >
                  {player.rankPosition === 1 ? (
                    <Crown className="size-3.5" />
                  ) : (
                    `#${player.rankPosition}`
                  )}
                </span>

                <PlayerAvatar
                  name={player.displayName}
                  avatarUrl={player.avatarUrl}
                  avatarPreset={player.avatarPreset}
                  size="sm"
                />

                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {player.displayName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    @{player.username} • {player.neighborhood}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p
                  className={cn(
                    "text-xs font-extrabold",
                    period === "annual" ? "text-amber-700 dark:text-amber-300" : "text-primary"
                  )}
                >
                  {player.totalPoints} pts
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {player.wins} {player.wins === 1 ? "vitória" : "vitórias"}
                </p>
              </div>
            </Link>
          ))
        ) : (
          <div className="rounded-lg border border-dashed border-border px-3 py-8 text-center text-xs text-muted-foreground">
            {period === "monthly"
              ? `Ainda não há pontuações registradas em ${currentMonthLabel}/${currentYear}.`
              : `Ainda não há pontuações registradas na temporada ${currentYear}.`}
          </div>
        )}

        <Link
          href="/ranking"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "mt-2 w-full gap-1.5"
          )}
        >
          <Trophy className="size-3.5 text-amber-400" />
          Ver Ranking & Equipes LABG
        </Link>
      </CardContent>
    </Card>
  );
}
