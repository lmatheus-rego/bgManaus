"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  BookmarkPlus,
  CalendarClock,
  Crown,
  Dice5,
  Dices,
  HeartHandshake,
  Hourglass,
  Lock,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  normalizeNeighborhood,
  VERSATILE_PREFERENCE,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import { formatDurationHuman } from "@/lib/utils/play-timer-storage";
import type { Profile } from "@/types/database";
import { EditProfileDialog } from "./edit-profile-dialog";
import { LudotecaTabs } from "./ludoteca-tabs";
import type {
  ProfilePlayStats,
  ProfileRankingInfo,
  ProfileTeamInfo,
  UserGameWithGame,
} from "./types";

interface ProfileViewProps {
  profile: Profile;
  userGames: UserGameWithGame[];
  teams: ProfileTeamInfo[];
  annualRanking: ProfileRankingInfo | null;
  currentYear: number;
  isOwnProfile: boolean;
  defaultAddress?: string | null;
  playStats?: ProfilePlayStats;
}

const ROLE_BADGE_MAP: Record<
  "organizer" | "admin",
  { label: string; className: string }
> = {
  organizer: {
    label: "Organizador LABG",
    className:
      "border-blue-600/35 bg-blue-600/10 text-blue-800 dark:text-blue-200",
  },
  admin: {
    label: "Admin",
    className:
      "border-primary/40 bg-primary/15 text-primary",
  },
};

export function ProfileView({
  profile,
  userGames,
  teams,
  annualRanking,
  currentYear,
  isOwnProfile,
  defaultAddress = null,
  playStats = {
    totalPlays: 0,
    totalSeconds: 0,
    distinctGames: 0,
    wins: 0,
  },
}: ProfileViewProps) {
  const [activeSection, setActiveSection] = useState<
    "sobre" | "ludoteca" | "partidas"
  >("sobre");

  const displayName = profile.full_name || profile.username;
  const neighborhoodLabel = normalizeNeighborhood(profile.neighborhood);
  const roleBadge =
    profile.role === "admin" || profile.role === "organizer"
      ? ROLE_BADGE_MAP[profile.role]
      : null;

  const ownedCount = userGames.filter((g) => g.is_owned).length;
  const wantToPlayItems = userGames.filter((g) => g.want_to_play && g.game);
  const favoriteStyles = profile.favorite_styles ?? [];
  const favoriteMechanics = profile.favorite_mechanics ?? [];
  const availabilityDays = profile.availability_days ?? [];
  const availabilityPeriods = profile.availability_periods ?? [];

  const isVersatile =
    favoriteStyles.includes(VERSATILE_PREFERENCE) ||
    favoriteMechanics.includes(VERSATILE_PREFERENCE);

  const needsMatchSetup =
    isOwnProfile &&
    (availabilityDays.length === 0 ||
      (favoriteStyles.length === 0 && favoriteMechanics.length === 0));

  return (
    <div className="space-y-5">
      {/* Cabeçalho Compacto do Jogador */}
      <Card className="gap-0 overflow-hidden border-border py-0">
        <div className="bg-encontro-aguas bg-marajoara-subtle h-14 sm:h-16" />
        <CardContent className="space-y-4 pt-3.5 pb-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="-mt-9 shrink-0 sm:-mt-10">
                <PlayerAvatar
                  name={displayName}
                  avatarUrl={profile.avatar_url}
                  avatarPreset={profile.avatar_preset}
                  size="lg"
                  className="!size-16 border-4 border-card shadow-md sm:!size-20"
                  fallbackClassName="text-lg sm:text-xl"
                />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1 className="break-words text-lg font-bold tracking-tight text-foreground sm:text-2xl">
                    {displayName}
                  </h1>
                  {roleBadge && (
                    <Badge
                      variant="outline"
                      className={cn("gap-1 text-[10px]", roleBadge.className)}
                    >
                      <ShieldCheck className="size-3" />
                      {roleBadge.label}
                    </Badge>
                  )}
                  {isVersatile && (
                    <Badge className="gap-1 bg-blue-700 text-[10px] text-white">
                      <Sparkles className="size-2.5" />
                      Versátil
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground sm:text-sm">
                  <span className="font-medium text-foreground/85">
                    @{profile.username}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5 text-primary" />
                    {neighborhoodLabel}
                  </span>
                  {profile.hobby_time && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                      <Hourglass className="size-3" />
                      {profile.hobby_time}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:pb-0.5">
              {isOwnProfile ? (
                <EditProfileDialog
                  profile={profile}
                  defaultAddress={defaultAddress}
                  triggerLabel="Editar Perfil"
                  triggerVariant="default"
                />
              ) : (
                <Link
                  href={`/mensagens?user=${profile.id}`}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "gap-1.5 font-semibold"
                  )}
                >
                  <MessageSquare className="size-3.5" />
                  Enviar Mensagem
                </Link>
              )}
              <Link
                href="/match"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5"
                )}
              >
                <HeartHandshake className="size-3.5 text-primary" />
                Matches
              </Link>
              <Link
                href="/partidas"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5"
                )}
              >
                <Timer className="size-3.5 text-amber-500" />
                Partidas
              </Link>
            </div>
          </div>

          {needsMatchSetup && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              <span>
                Marque seus horários e gostos para receber melhores Matches.
              </span>
              <EditProfileDialog
                profile={profile}
                defaultAddress={defaultAddress}
                triggerLabel="Completar"
                triggerVariant="outline"
              />
            </div>
          )}

          {/* 4 Números Rápidos */}
          <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveSection("ludoteca")}
              className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-left transition-colors hover:border-primary/40"
            >
              <p className="text-[11px] text-muted-foreground">Coleção</p>
              <p className="text-base font-bold text-foreground">
                {ownedCount}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  jogos
                </span>
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection("partidas")}
              className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-left transition-colors hover:border-primary/40"
            >
              <p className="text-[11px] text-muted-foreground">Partidas</p>
              <p className="text-base font-bold text-foreground">
                {playStats.totalPlays}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection("partidas")}
              className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-left transition-colors hover:border-primary/40"
            >
              <p className="text-[11px] text-muted-foreground">Tempo Jogado</p>
              <p className="text-base font-bold text-primary">
                {playStats.totalSeconds > 0
                  ? formatDurationHuman(playStats.totalSeconds)
                  : "0 min"}
              </p>
            </button>
            <Link
              href="/ranking"
              className="rounded-xl border border-border bg-muted/30 px-3 py-2 text-left transition-colors hover:border-amber-500/40"
            >
              <p className="text-[11px] text-muted-foreground">
                Ranking LABG {currentYear}
              </p>
              <p className="text-base font-bold text-amber-600 dark:text-amber-400">
                {annualRanking ? `#${annualRanking.rank_position}` : "—"}
              </p>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Abas Limpas do Perfil */}
      <Tabs
        value={activeSection}
        onValueChange={(val) => {
          if (val === "sobre" || val === "ludoteca" || val === "partidas") {
            setActiveSection(val);
          }
        }}
      >
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid">
          <TabsTrigger value="sobre" className="text-xs sm:text-sm">
            Perfil
          </TabsTrigger>
          <TabsTrigger value="ludoteca" className="gap-1.5 text-xs sm:text-sm">
            Ludoteca
            <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
              {userGames.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="partidas" className="gap-1.5 text-xs sm:text-sm">
            Partidas
            <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
              {playStats.totalPlays}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* Aba 1: Horários, Preferências e História */}
        <TabsContent value="sobre" className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Horários & Dias */}
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <CalendarClock className="size-3.5 text-primary" />
                  Horários Disponíveis
                </div>

                {availabilityDays.length > 0 ||
                availabilityPeriods.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {availabilityDays.map((day) => (
                        <Badge
                          key={day}
                          variant="outline"
                          className="border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        >
                          {day}
                        </Badge>
                      ))}
                      {availabilityPeriods.map((period) => (
                        <Badge
                          key={period}
                          variant="outline"
                          className="border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        >
                          {period}
                        </Badge>
                      ))}
                    </div>
                    {profile.availability_notes && (
                      <p className="text-xs text-muted-foreground">
                        {profile.availability_notes}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nenhum horário selecionado ainda.
                  </p>
                )}

                {isOwnProfile && defaultAddress && (
                  <div className="flex items-center gap-1.5 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                    <Lock className="size-3 shrink-0 text-amber-500" />
                    <span>Endereço salvo para criar mesas (privado)</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Temáticas & Mecânicas */}
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Dices className="size-3.5 text-amber-500" />
                  Gostos &amp; Estilo
                </div>

                {favoriteStyles.length > 0 || favoriteMechanics.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(
                      new Set([...favoriteStyles, ...favoriteMechanics])
                    ).map((item) => (
                      <Badge
                        key={item}
                        variant={
                          item === VERSATILE_PREFERENCE
                            ? "default"
                            : "secondary"
                        }
                        className={cn(
                          "text-xs font-medium",
                          item === VERSATILE_PREFERENCE &&
                            "bg-emerald-600 text-white"
                        )}
                      >
                        {item}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma temática ou mecânica selecionada.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Bio / História (exibida apenas se preenchida) */}
          {(profile.bio || profile.boardgame_story) && (
            <Card>
              <CardContent className="space-y-2.5 p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <BookOpen className="size-3.5 text-amber-500" />
                  Sobre
                </div>
                {profile.bio && (
                  <p className="text-sm text-foreground/90">{profile.bio}</p>
                )}
                {profile.boardgame_story && (
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {profile.boardgame_story}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Jogos que Quero Jogar (exibido apenas se houver) */}
          {wantToPlayItems.length > 0 && (
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    <BookmarkPlus className="size-3.5 text-primary" />
                    Jogos que Quero Jogar
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Usados nos Matches
                  </span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {wantToPlayItems.map((item) => {
                    const game = item.game;
                    if (!game) return null;
                    const mechanics = (game.mechanics ?? []).slice(0, 2);
                    return (
                      <div
                        key={`want-${item.id}`}
                        className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/25 p-2.5"
                      >
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                          {game.cover_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={game.cover_url}
                              alt={game.title}
                              className="size-full object-contain"
                            />
                          ) : (
                            <Dice5 className="size-5 text-primary" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="line-clamp-1 text-xs font-bold text-foreground">
                            {game.title}
                          </p>
                          {mechanics.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {mechanics.map((m) => (
                                <Badge
                                  key={m}
                                  variant="secondary"
                                  className="px-1.5 py-0 text-[10px]"
                                >
                                  {m}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Equipes & LABG (compacto) */}
          {(teams.length > 0 || annualRanking) && (
            <Card>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  {annualRanking && (
                    <Badge
                      variant="outline"
                      className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                    >
                      <Trophy className="size-3.5 text-amber-500" />
                      #{annualRanking.rank_position} LABG ({annualRanking.total_points}{" "}
                      pts)
                    </Badge>
                  )}
                  {teams.map(({ id, team }) => (
                    <Link
                      key={id}
                      href="/ranking"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <Users className="size-3 text-primary" />
                      {team.name}
                      {team.captain_id === profile.id && (
                        <Crown className="size-3 text-amber-500" />
                      )}
                    </Link>
                  ))}
                </div>
                <Link
                  href="/ranking"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Ver Ranking LABG →
                </Link>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Aba 2: Ludoteca */}
        <TabsContent value="ludoteca" className="mt-4">
          <LudotecaTabs userGames={userGames} isOwnProfile={isOwnProfile} />
        </TabsContent>

        {/* Aba 3: Partidas */}
        <TabsContent value="partidas" className="mt-4">
          <Card>
            <CardContent className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-foreground">
                  Histórico &amp; Cronômetro de Partidas
                </h2>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {playStats.totalPlays} partida(s) •{" "}
                  {playStats.totalSeconds > 0
                    ? formatDurationHuman(playStats.totalSeconds)
                    : "0 min"}{" "}
                  na mesa • {playStats.wins} vitória(s)
                </p>
              </div>
              <Link
                href="/partidas"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "gap-1.5 self-start sm:self-auto"
                )}
              >
                <Timer className="size-4" />
                {isOwnProfile ? "Abrir Cronômetro / Registrar" : "Ver Partidas"}
              </Link>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
