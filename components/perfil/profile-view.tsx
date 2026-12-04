import Link from "next/link";
import {
  Award,
  Crown,
  Dices,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { EditProfileDialog } from "./edit-profile-dialog";
import { LudotecaTabs } from "./ludoteca-tabs";
import type {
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
}

const ROLE_BADGE_MAP: Record<
  "organizer" | "admin",
  { label: string; className: string }
> = {
  organizer: {
    label: "Organizador",
    className:
      "border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  admin: {
    label: "Administrador",
    className:
      "border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  },
};

export function ProfileView({
  profile,
  userGames,
  teams,
  annualRanking,
  currentYear,
  isOwnProfile,
}: ProfileViewProps) {
  const displayName = profile.full_name || profile.username;
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const roleBadge =
    profile.role === "admin" || profile.role === "organizer"
      ? ROLE_BADGE_MAP[profile.role]
      : null;

  const ownedCount = userGames.filter((g) => g.is_owned).length;
  const wishlistCount = userGames.filter((g) => g.want_to_play).length;
  const listingsCount = userGames.filter(
    (g) => g.listing_type !== "none"
  ).length;

  return (
    <div className="space-y-8">
      {/* Cabeçalho do Jogador + Card de Ranking Anual */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden border-border">
          <div className="h-24 bg-gradient-to-r from-[#0F5132] via-[#146c43] to-[#D97706]/80" />
          <CardContent className="-mt-12 space-y-5 pb-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Avatar className="size-24 border-4 border-card shadow-md sm:size-28">
                  <AvatarImage
                    src={profile.avatar_url ?? undefined}
                    alt={displayName}
                  />
                  <AvatarFallback className="bg-primary/15 text-2xl font-bold text-primary">
                    {initials || "BG"}
                  </AvatarFallback>
                </Avatar>

                <div className="space-y-1 pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                      {displayName}
                    </h1>
                    {roleBadge && (
                      <Badge
                        variant="outline"
                        className={cn("gap-1", roleBadge.className)}
                      >
                        <ShieldCheck className="size-3" />
                        {roleBadge.label}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground/80">
                      @{profile.username}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-primary" />
                      {profile.neighborhood || "Manaus"} • AM
                    </span>
                  </div>
                </div>
              </div>

              {isOwnProfile && (
                <div className="flex items-center gap-2 sm:pb-1">
                  <EditProfileDialog profile={profile} />
                </div>
              )}
            </div>

            {/* Bio */}
            {profile.bio ? (
              <p className="max-w-3xl text-sm leading-relaxed text-foreground/90">
                {profile.bio}
              </p>
            ) : isOwnProfile ? (
              <p className="text-sm italic text-muted-foreground">
                Você ainda não escreveu uma bio. Clique em &ldquo;Editar
                Perfil&rdquo; para contar um pouco sobre seus jogos favoritos!
              </p>
            ) : null}

            {/* Métricas rápidas da ludoteca */}
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{ownedCount}</strong> na
                coleção
              </span>
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{wishlistCount}</strong>{" "}
                quero jogar
              </span>
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{listingsCount}</strong>{" "}
                anúncio(s) no bazar
              </span>
            </div>

            {/* Mecânicas, Estilos e Equipes */}
            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Dices className="size-3.5 text-primary" />
                  Mecânicas Favoritas
                </div>
                {profile.favorite_mechanics.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.favorite_mechanics.map((mech) => (
                      <Badge
                        key={mech}
                        variant="secondary"
                        className="font-normal"
                      >
                        {mech}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nenhuma mecânica selecionada.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Sparkles className="size-3.5 text-amber-600" />
                  Estilos Favoritos
                </div>
                {profile.favorite_styles.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.favorite_styles.map((style) => (
                      <Badge
                        key={style}
                        variant="outline"
                        className="border-amber-500/30 bg-amber-50/70 font-normal text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                      >
                        {style}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nenhum estilo selecionado.
                  </p>
                )}
              </div>
            </div>

            {/* Equipes */}
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <Users className="size-3.5 text-primary" />
                Equipes na Comunidade
              </div>
              {teams.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {teams.map(({ id, team }) => {
                    const isCaptain = team.captain_id === profile.id;
                    const teamInitials = team.name
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <Link
                        key={id}
                        href="/ranking"
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <Avatar size="sm">
                          <AvatarImage
                            src={team.avatar_url ?? undefined}
                            alt={team.name}
                          />
                          <AvatarFallback className="bg-primary/15 text-[10px] font-bold text-primary">
                            {teamInitials}
                          </AvatarFallback>
                        </Avatar>
                        <span>{team.name}</span>
                        {isCaptain && (
                          <Badge
                            variant="secondary"
                            className="gap-0.5 px-1.5 text-[10px]"
                          >
                            <Crown className="size-2.5 text-amber-600" />
                            Capitão
                          </Badge>
                        )}
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Ainda não participa de nenhuma equipe.{" "}
                  <Link
                    href="/ranking"
                    className="font-medium text-primary hover:underline"
                  >
                    Explorar equipes e ranking
                  </Link>
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Card de Posição no Ranking Anual */}
        <Card className="flex flex-col justify-between border-amber-500/30 bg-gradient-to-b from-amber-50/60 via-card to-card dark:from-amber-950/20">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Trophy className="size-5 text-amber-600" />
                Ranking Anual {currentYear}
              </CardTitle>
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-100/70 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
              >
                Temporada
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-2">
            {annualRanking ? (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between rounded-xl border border-amber-500/20 bg-card p-4 shadow-2xs">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Posição Geral
                    </p>
                    <p className="text-3xl font-extrabold tracking-tight text-primary">
                      #{annualRanking.rank_position}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-muted-foreground">
                      Total de Pontos
                    </p>
                    <p className="text-2xl font-bold text-amber-600">
                      {annualRanking.total_points}{" "}
                      <span className="text-xs font-medium text-muted-foreground">
                        pts
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Award className="size-3.5 text-amber-600" />
                      Vitórias (1º lugar)
                    </div>
                    <p className="mt-1 text-lg font-bold text-foreground">
                      {annualRanking.wins}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Trophy className="size-3.5 text-primary" />
                      Torneios jogados
                    </div>
                    <p className="mt-1 text-lg font-bold text-foreground">
                      {annualRanking.competitions_played}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/70 px-4 py-8 text-center">
                <Trophy className="mb-2 size-8 text-muted-foreground/60" />
                <p className="text-sm font-semibold text-foreground">
                  Sem pontuação em {currentYear}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Participe dos campeonatos e ligas da comunidade de Manaus para
                  entrar no ranking!
                </p>
              </div>
            )}

            <Link
              href="/ranking"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "w-full justify-center gap-1.5"
              )}
            >
              <Trophy className="size-3.5 text-amber-600" />
              Ver Ranking Completo
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Ludoteca Interativa em 4 Abas */}
      <LudotecaTabs userGames={userGames} isOwnProfile={isOwnProfile} />
    </div>
  );
}
