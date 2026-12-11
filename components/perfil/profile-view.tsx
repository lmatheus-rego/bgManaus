import Link from "next/link";
import {
  Award,
  BookOpen,
  CalendarClock,
  Clock,
  Crown,
  Dice5,
  Dices,
  Heart,
  HeartHandshake,
  Hourglass,
  Lock,
  MapPin,
  Scale,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { normalizeNeighborhood } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import { formatDurationHuman } from "@/lib/utils/play-timer-storage";
import type { Profile } from "@/types/database";
import { EditProfileDialog } from "./edit-profile-dialog";
import { InlineProfileEditor } from "./inline-profile-editor";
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
    className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  admin: {
    label: "Administrador",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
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
  const displayName = profile.full_name || profile.username;
  const neighborhoodLabel = normalizeNeighborhood(profile.neighborhood);

  const roleBadge =
    profile.role === "admin" || profile.role === "organizer"
      ? ROLE_BADGE_MAP[profile.role]
      : null;

  const ownedCount = userGames.filter((g) => g.is_owned).length;
  const wishlistCount = userGames.filter((g) => g.want_to_play).length;
  const favoriteItems = userGames.filter((g) => g.is_favorite && g.game);
  const listingsCount = userGames.filter(
    (g) => g.listing_type !== "none"
  ).length;

  const favoriteStyles = profile.favorite_styles ?? [];
  const favoriteMechanics = profile.favorite_mechanics ?? [];
  const availabilityDays = profile.availability_days ?? [];
  const availabilityPeriods = profile.availability_periods ?? [];

  const isProfileIncomplete =
    isOwnProfile &&
    (!profile.full_name ||
      !profile.boardgame_story ||
      favoriteStyles.length === 0 ||
      availabilityDays.length === 0);

  return (
    <div className="space-y-8">
      {/* Banner de incentivo para completar o perfil */}
      {isProfileIncomplete && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3.5 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
              Complete seu perfil no Mesa Aberta Manaus!
            </p>
            <p className="text-xs text-amber-800/80 dark:text-amber-200/80">
              Preencha seus dados abaixo (avatar, apelido, história com jogos &
              RPG, disponibilidade e endereço privado para mesas).
            </p>
          </div>
          <EditProfileDialog
            profile={profile}
            defaultAddress={defaultAddress}
            triggerLabel="Editar no Modal"
            triggerVariant="default"
          />
        </div>
      )}

      {/* Cabeçalho do Jogador + Card de Ranking Anual LABG */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden border-border">
          <div className="bg-encontro-aguas bg-marajoara-subtle h-28 border-b border-border/60" />
          <CardContent className="-mt-14 space-y-5 pb-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <PlayerAvatar
                  name={displayName}
                  avatarUrl={profile.avatar_url}
                  avatarPreset={profile.avatar_preset}
                  size="lg"
                  className="size-24 border-4 border-card shadow-lg sm:size-28"
                  fallbackClassName="text-2xl"
                />

                <div className="space-y-1.5 pb-1">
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
                    <span className="font-medium text-foreground/85">
                      @{profile.username}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-primary" />
                      {neighborhoodLabel} • Manaus/AM
                    </span>
                    {profile.hobby_time && (
                      <span className="inline-flex items-center gap-1 text-amber-700/90 dark:text-amber-300/90">
                        <Hourglass className="size-3.5" />
                        {profile.hobby_time}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {isOwnProfile && (
                <div className="flex items-center gap-2 sm:pb-1">
                  <EditProfileDialog
                    profile={profile}
                    defaultAddress={defaultAddress}
                  />
                </div>
              )}
            </div>

            {/* Aviso privado de endereço salvo (apenas dono) */}
            {isOwnProfile && defaultAddress && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                <Lock className="size-3.5 shrink-0 text-amber-400" />
                <span>
                  <strong className="text-foreground">
                    Endereço salvo para mesas (privado):
                  </strong>{" "}
                  disponível apenas para você preencher novas mesas rapidamente.
                </span>
              </div>
            )}

            {/* Bio + História com o Board Game */}
            <div className="space-y-3">
              {profile.bio && (
                <p className="max-w-3xl text-sm leading-relaxed text-foreground/90">
                  {profile.bio}
                </p>
              )}

              {profile.boardgame_story ? (
                <div className="rounded-xl border border-border bg-muted/30 p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-700 dark:text-amber-300 uppercase">
                    <BookOpen className="size-3.5" />
                    História com Board Games & RPG
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                    {profile.boardgame_story}
                  </p>
                </div>
              ) : (
                isOwnProfile && (
                  <p className="text-sm italic text-muted-foreground">
                    Conte sua história nos tabuleiros e mesas de RPG clicando em
                    &ldquo;Editar Meus Dados&rdquo;.
                  </p>
                )
              )}
            </div>

            {/* Métricas rápidas da ludoteca */}
            <div className="flex flex-wrap gap-2.5 text-xs text-muted-foreground">
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{ownedCount}</strong> na
                coleção
              </span>
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{favoriteItems.length}</strong>{" "}
                favorito(s)
              </span>
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{wishlistCount}</strong>{" "}
                quero jogar
              </span>
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                <strong className="text-foreground">{listingsCount}</strong>{" "}
                no bazar
              </span>
            </div>

            {/* Disponibilidade Geral de Dias e Horários */}
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <CalendarClock className="size-3.5 text-primary" />
                Disponibilidade de Dias e Horários
              </div>
              {availabilityDays.length > 0 ||
              availabilityPeriods.length > 0 ||
              profile.availability_notes ? (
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
                  Disponibilidade ainda não informada.
                </p>
              )}
            </div>

            {/* Tipos de Jogos e Mecânicas Favoritas */}
            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Sparkles className="size-3.5 text-amber-400" />
                  Tipos de Jogos Favoritos
                </div>
                {favoriteStyles.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {favoriteStyles.map((style) => (
                      <Badge
                        key={style}
                        variant="outline"
                        className="border-amber-500/35 bg-amber-500/15 font-normal text-amber-800 dark:text-amber-200"
                      >
                        {style}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Nenhum tipo selecionado.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Dices className="size-3.5 text-primary" />
                  Mecânicas Favoritas
                </div>
                {favoriteMechanics.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {favoriteMechanics.map((mech) => (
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
            </div>

            {/* Equipes */}
            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <Users className="size-3.5 text-primary" />
                Equipes na Comunidade LABG
              </div>
              {teams.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {teams.map(({ id, team }) => {
                    const isCaptain = team.captain_id === profile.id;
                    return (
                      <Link
                        key={id}
                        href="/ranking"
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <PlayerAvatar
                          name={team.name}
                          avatarUrl={team.avatar_url}
                          size="sm"
                        />
                        <span>{team.name}</span>
                        {isCaptain && (
                          <Badge
                            variant="secondary"
                            className="gap-0.5 px-1.5 text-[10px]"
                          >
                            <Crown className="size-2.5 text-amber-400" />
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
                    Explorar equipes e ranking LABG
                  </Link>
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Card de Posição no Ranking Anual LABG */}
        <Card className="flex flex-col justify-between border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-card to-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Trophy className="size-5 text-amber-400" />
                Ranking LABG {currentYear}
              </CardTitle>
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
              >
                Temporada
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-2">
            {annualRanking ? (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between rounded-xl border border-amber-500/25 bg-background/60 p-4 shadow-2xs">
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
                    <p className="text-2xl font-bold text-amber-400">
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
                      <Award className="size-3.5 text-amber-400" />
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
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/40 px-4 py-8 text-center">
                <Trophy className="mb-2 size-8 text-muted-foreground/60" />
                <p className="text-sm font-semibold text-foreground">
                  Sem pontuação em {currentYear}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Participe das etapas da Liga Amazonense de Board Game (LABG)
                  para pontuar no ranking!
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
              <Trophy className="size-3.5 text-amber-400" />
              Ver Ranking LABG Completo
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Edição direta na página para o próprio jogador */}
      {isOwnProfile && (
        <InlineProfileEditor
          profile={profile}
          defaultAddress={defaultAddress}
          defaultOpen={isProfileIncomplete}
        />
      )}

      {/* Seção Destacada: Jogos Favoritos */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300">
              <Heart className="size-4 fill-current" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                Jogos Favoritos em Destaque
              </h2>
              <p className="text-xs text-muted-foreground">
                Os títulos que mais representam o gosto de{" "}
                {isOwnProfile ? "você" : displayName} na mesa.
              </p>
            </div>
          </div>
        </div>

        {favoriteItems.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {favoriteItems.map((item) => {
              const game = item.game;
              if (!game) return null;
              return (
                <Card
                  key={`fav-${item.id}`}
                  className="border-rose-500/25 bg-gradient-to-br from-rose-500/10 via-card to-card transition-colors hover:border-rose-500/45"
                >
                  <CardContent className="flex items-center gap-3 p-3.5">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                      {game.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.cover_url}
                          alt={game.title}
                          className="size-full object-contain"
                        />
                      ) : (
                        <Dice5 className="size-6 text-rose-700 dark:text-rose-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="line-clamp-2 text-sm font-bold leading-snug text-foreground">
                        {game.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        {(game.min_players || game.max_players) && (
                          <span className="inline-flex items-center gap-0.5">
                            <Users className="size-3" />
                            {game.min_players ?? "?"}–{game.max_players ?? "?"}
                          </span>
                        )}
                        {game.playtime_minutes && (
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="size-3" />
                            {game.playtime_minutes}m
                          </span>
                        )}
                        {game.weight && (
                          <span className="inline-flex items-center gap-0.5">
                            <Scale className="size-3" />
                            {Number(game.weight).toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed bg-card/60">
            <CardContent className="flex flex-col items-center justify-center gap-1 py-6 text-center">
              <Heart className="size-5 text-rose-400/70" />
              <p className="text-sm font-medium text-foreground">
                {isOwnProfile
                  ? "Você ainda não destacou nenhum jogo favorito"
                  : "Este jogador ainda não destacou seus jogos favoritos"}
              </p>
              <p className="text-xs text-muted-foreground">
                {isOwnProfile
                  ? "Use a barra abaixo para adicionar um jogo diretamente em Favorito ou clique no coração em qualquer jogo da sua ludoteca."
                  : "Quando ele marcar favoritos na ludoteca, aparecerão aqui."}
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Resumo do Diário de Partidas & Tempo Jogado */}
      <Card className="border-primary/20 bg-card">
        <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
              <Timer className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Diário de Partidas &amp; Tempo de Jogo
              </h2>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">
                  {playStats.totalPlays}
                </strong>{" "}
                {playStats.totalPlays === 1 ? "partida" : "partidas"} •{" "}
                <strong className="text-primary">
                  {playStats.totalSeconds > 0
                    ? formatDurationHuman(playStats.totalSeconds)
                    : "0 min"}
                </strong>{" "}
                jogados •{" "}
                <strong className="text-foreground">
                  {playStats.distinctGames}
                </strong>{" "}
                {playStats.distinctGames === 1 ? "jogo" : "jogos"} •{" "}
                <strong className="text-amber-600 dark:text-amber-400">
                  {playStats.wins}
                </strong>{" "}
                {playStats.wins === 1 ? "vitória" : "vitórias"}
              </p>
            </div>
          </div>

          <Link
            href="/partidas"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start sm:self-auto"
            )}
          >
            <Timer className="size-4 text-primary" />
            {isOwnProfile ? "Cronometrar / Registrar Partida" : "Ver Partidas"}
          </Link>
        </CardContent>
      </Card>

      {isOwnProfile && (
        <Card className="border-amber-500/30 bg-gradient-to-r from-primary/5 via-card to-amber-500/5">
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <HeartHandshake className="size-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Match de Jogadores em Manaus
                </h2>
                <p className="text-xs text-muted-foreground">
                  Veja quem tem os mesmos horários disponíveis, temáticas/mecânicas
                  parecidas (ou perfil Versátil) e jogos em comum com você.
                </p>
              </div>
            </div>

            <Link
              href="/match"
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "gap-1.5 self-start sm:self-auto"
              )}
            >
              <HeartHandshake className="size-4" />
              Ver Meus Matches
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Ludoteca Interativa em 4 Abas */}
      <LudotecaTabs userGames={userGames} isOwnProfile={isOwnProfile} />
    </div>
  );
}
