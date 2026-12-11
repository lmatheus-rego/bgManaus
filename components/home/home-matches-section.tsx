"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Dice5,
  HeartHandshake,
  LogIn,
  MapPin,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  normalizeNeighborhood,
  VERSATILE_PREFERENCE,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { PlayerMatchResult } from "@/lib/utils/player-match";

interface HomeMatchesSectionProps {
  isAuthenticated: boolean;
  matches: PlayerMatchResult[];
  needsProfileSetup: boolean;
}

function getScoreBadgeClass(score: number): string {
  if (score >= 70) {
    return "border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (score >= 40) {
    return "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200";
  }
  return "border-border bg-muted text-muted-foreground";
}

export function HomeMatchesSection({
  isAuthenticated,
  matches,
  needsProfileSetup,
}: HomeMatchesSectionProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground sm:text-xl">
            <HeartHandshake className="size-5 text-primary" />
            Seus Matches
          </h2>
          <p className="text-xs text-muted-foreground">
            Do mais compatível ao menos compatível por horários, gostos e jogos.
          </p>
        </div>

        <Link
          href="/match"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "shrink-0 gap-1 text-primary"
          )}
        >
          Ver todos
          <ArrowRight className="size-4" />
        </Link>
      </div>

      {!isAuthenticated ? (
        <Card className="border-primary/20 bg-card/80">
          <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <p className="text-sm text-muted-foreground">
              Entre para ver jogadores de Manaus com os mesmos horários e gostos
              que você.
            </p>
            <Link
              href="/login?redirect=/match"
              className={cn(
                buttonVariants({ size: "sm" }),
                "shrink-0 gap-1.5 self-start sm:self-auto"
              )}
            >
              <LogIn className="size-4" />
              Entrar para ver Matches
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {needsProfileSetup && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <span>
                Marque seus horários e gostos (ou &ldquo;Versátil&rdquo;) para
                afinar seus matches.
              </span>
              <Link
                href="/meu-perfil"
                className={cn(
                  buttonVariants({ size: "xs" }),
                  "bg-amber-500 font-semibold text-stone-950 hover:bg-amber-400"
                )}
              >
                Completar Perfil
              </Link>
            </div>
          )}

          {matches.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-7 text-center text-xs text-muted-foreground">
                Nenhum outro jogador cadastrado ainda para comparar.
              </CardContent>
            </Card>
          ) : (
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0">
              {matches.map((match) => {
                const p = match.candidate.profile;
                const displayName = p.full_name || p.username;
                const neighborhood = normalizeNeighborhood(p.neighborhood);
                const topTags = Array.from(
                  new Set([
                    ...match.sharedStyles,
                    ...match.sharedMechanics,
                    ...match.candidateStylesNormalized,
                  ])
                )
                  .filter((t) => t !== VERSATILE_PREFERENCE)
                  .slice(0, 2);
                const topGame = match.sharedGames[0] ?? null;

                return (
                  <Card
                    key={p.id}
                    className="flex min-w-[258px] shrink-0 snap-start flex-col justify-between border-border transition-all hover:border-primary/40 hover:shadow-sm lg:min-w-0"
                  >
                    <CardContent className="space-y-3 p-3.5">
                      {/* Topo: Avatar + Nome + % Match */}
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/perfil/${p.username}`}
                          className="flex min-w-0 items-center gap-2.5"
                        >
                          <PlayerAvatar
                            name={displayName}
                            avatarUrl={p.avatar_url}
                            avatarPreset={p.avatar_preset}
                            size="default"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-foreground hover:text-primary">
                              {displayName}
                            </p>
                            <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                              <MapPin className="size-3 shrink-0 text-primary" />
                              <span className="truncate">{neighborhood}</span>
                            </p>
                          </div>
                        </Link>

                        <Badge
                          variant="outline"
                          className={cn(
                            "shrink-0 px-2 py-0.5 text-[11px] font-extrabold",
                            getScoreBadgeClass(match.score)
                          )}
                        >
                          {match.score}%
                        </Badge>
                      </div>

                      {/* Coincidências curtas */}
                      <div className="space-y-1.5 text-[11px]">
                        {(match.sharedDays.length > 0 ||
                          match.sharedPeriods.length > 0) && (
                          <div className="flex flex-wrap items-center gap-1">
                            <CalendarClock className="size-3 shrink-0 text-primary" />
                            {match.sharedDays.slice(0, 2).map((d) => (
                              <Badge
                                key={d}
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {d.slice(0, 3)}
                              </Badge>
                            ))}
                            {match.sharedPeriods.slice(0, 1).map((per) => (
                              <Badge
                                key={per}
                                variant="outline"
                                className="border-amber-500/40 bg-amber-500/10 px-1.5 py-0 text-[10px] text-amber-800 dark:text-amber-200"
                              >
                                {per}
                              </Badge>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1">
                          {match.isCandidateVersatile && (
                            <Badge className="gap-0.5 bg-emerald-600 px-1.5 py-0 text-[10px] text-white">
                              <Sparkles className="size-2.5" />
                              Versátil
                            </Badge>
                          )}
                          {topTags.map((tag) => (
                            <Badge
                              key={tag}
                              variant="outline"
                              className="max-w-32 truncate px-1.5 py-0 text-[10px]"
                            >
                              {tag}
                            </Badge>
                          ))}
                        </div>

                        {topGame && (
                          <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                            <Dice5 className="size-3 shrink-0 text-primary" />
                            <span className="truncate">{topGame.title}</span>
                          </p>
                        )}
                      </div>
                    </CardContent>

                    <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-muted/20 px-3.5 py-2">
                      <Link
                        href={`/mensagens?user=${p.id}`}
                        className={cn(
                          buttonVariants({ size: "xs" }),
                          "gap-1 font-semibold"
                        )}
                      >
                        <MessageSquare className="size-3" />
                        Chamar
                      </Link>
                      <Link
                        href={`/perfil/${p.username}`}
                        className="text-[11px] font-semibold text-primary hover:underline"
                      >
                        Ver perfil →
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
