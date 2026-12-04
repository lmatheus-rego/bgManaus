import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Compass,
  Dice5,
  MapPin,
  PlusCircle,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DIFFICULTY_LABELS,
  formatBRL,
  GAME_TABLE_SAFE_COLUMNS,
  LISTING_TYPE_LABELS,
  MONTHS_PT,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type {
  AnnualIndividualRanking,
  CommunityEvent,
  GameTableSafe,
  ListingType,
  MonthlyIndividualRanking,
} from "@/types/database";

export const dynamic = "force-dynamic";

interface TableCardData {
  table: GameTableSafe;
  hostName: string;
  hostUsername: string | null;
  approvedCount: number;
  games: Array<{ id: string; title: string; cover_url: string | null }>;
}

interface BazarListingPreview {
  id: string;
  listing_type: ListingType;
  price: number | null;
  condition: string | null;
  photos: string[];
  game: {
    id: string;
    title: string;
    cover_url: string | null;
  } | null;
  seller: {
    id: string;
    username: string;
    full_name: string | null;
    neighborhood: string;
  } | null;
}

interface TableGameJoinRow {
  table_id: string;
  game: {
    id: string;
    title: string;
    cover_url: string | null;
  } | null;
}

function getManausCurrentYearMonth(): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Manaus",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date());

  const year = Number(
    parts.find((p) => p.type === "year")?.value ?? new Date().getFullYear()
  );
  const month = Number(
    parts.find((p) => p.type === "month")?.value ?? new Date().getMonth() + 1
  );
  return { year, month };
}

function formatDateTimeManaus(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Manaus",
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "BG"
  );
}

async function loadDashboardData() {
  const { year: currentYear, month: currentMonth } =
    getManausCurrentYearMonth();

  const emptyState = {
    tables: [] as TableCardData[],
    monthlyTop3: [] as MonthlyIndividualRanking[],
    annualTop3: [] as AnnualIndividualRanking[],
    bazarListings: [] as BazarListingPreview[],
    upcomingEvents: [] as CommunityEvent[],
    currentYear,
    currentMonth,
  };

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    return emptyState;
  }

  try {
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    const [
      tablesRes,
      monthlyRankingRes,
      annualRankingRes,
      bazarRes,
      eventsRes,
    ] = await Promise.all([
      supabase
        .from("game_tables")
        .select(GAME_TABLE_SAFE_COLUMNS)
        .eq("status", "open")
        .gte("scheduled_at", nowIso)
        .order("scheduled_at", { ascending: true })
        .limit(4),
      supabase
        .from("v_monthly_individual_ranking")
        .select("*")
        .eq("year", currentYear)
        .eq("month", currentMonth)
        .order("rank_position", { ascending: true })
        .limit(3),
      supabase
        .from("v_annual_individual_ranking")
        .select("*")
        .eq("year", currentYear)
        .order("rank_position", { ascending: true })
        .limit(3),
      supabase
        .from("user_games")
        .select(
          "id, listing_type, price, condition, photos, game:games(id, title, cover_url), seller:profiles(id, username, full_name, neighborhood)"
        )
        .neq("listing_type", "none")
        .order("updated_at", { ascending: false })
        .limit(4),
      supabase
        .from("events")
        .select("*")
        .gte("event_date", nowIso)
        .order("event_date", { ascending: true })
        .limit(3),
    ]);

    const rawTables = (tablesRes.data ?? []) as GameTableSafe[];
    let enrichedTables: TableCardData[] = [];

    if (rawTables.length > 0) {
      const tableIds = rawTables.map((t) => t.id);
      const hostIds = Array.from(new Set(rawTables.map((t) => t.host_id)));

      const [hostsRes, tableGamesRes, participantsRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, username, full_name")
          .in("id", hostIds),
        supabase
          .from("table_games")
          .select("table_id, game:games(id, title, cover_url)")
          .in("table_id", tableIds),
        supabase
          .from("table_participants")
          .select("table_id")
          .in("table_id", tableIds)
          .eq("status", "approved"),
      ]);

      const hostMap = new Map(
        (hostsRes.data ?? []).map((h) => [h.id, h])
      );

      const gamesByTable = new Map<
        string,
        Array<{ id: string; title: string; cover_url: string | null }>
      >();
      for (const row of (tableGamesRes.data ?? []) as TableGameJoinRow[]) {
        if (!row.game) continue;
        const list = gamesByTable.get(row.table_id) ?? [];
        list.push(row.game);
        gamesByTable.set(row.table_id, list);
      }

      const approvedCountByTable = new Map<string, number>();
      for (const row of participantsRes.data ?? []) {
        approvedCountByTable.set(
          row.table_id,
          (approvedCountByTable.get(row.table_id) ?? 0) + 1
        );
      }

      enrichedTables = rawTables.map((table) => {
        const host = hostMap.get(table.host_id);
        return {
          table,
          hostName: host?.full_name || host?.username || "Anfitrião",
          hostUsername: host?.username ?? null,
          approvedCount: approvedCountByTable.get(table.id) ?? 0,
          games: gamesByTable.get(table.id) ?? [],
        };
      });
    }

    return {
      tables: enrichedTables,
      monthlyTop3: (monthlyRankingRes.data ?? []) as MonthlyIndividualRanking[],
      annualTop3: (annualRankingRes.data ?? []) as AnnualIndividualRanking[],
      bazarListings: (bazarRes.data ?? []) as unknown as BazarListingPreview[],
      upcomingEvents: (eventsRes.data ?? []) as CommunityEvent[],
      currentYear,
      currentMonth,
    };
  } catch {
    return emptyState;
  }
}

export default async function DashboardHomePage() {
  const {
    tables,
    monthlyTop3,
    annualTop3,
    bazarListings,
    upcomingEvents,
    currentYear,
    currentMonth,
  } = await loadDashboardData();

  const currentMonthLabel =
    MONTHS_PT.find((m) => m.value === currentMonth)?.label ?? "Mês Atual";

  return (
    <div className="space-y-8">
      {/* Hero da Comunidade BG Manaus */}
      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-[#0F5132] via-[#135c39] to-[#0a3622] p-6 text-white shadow-sm sm:p-8 lg:p-10">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-amber-200 backdrop-blur-xs">
            <Sparkles className="size-3.5" />
            Comunidade de Board Games de Manaus • AM
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
            Sua próxima mesa de tabuleiro em Manaus começa aqui.
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">
            Encontre partidas presenciais no seu bairro, negocie jogos no Bazar
            Manauara, acompanhe o ranking oficial da temporada e fique por
            dentro dos encontrões da cidade.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/mesas/nova"
              className={cn(
                buttonVariants({ size: "lg" }),
                "gap-2 bg-amber-500 font-semibold text-stone-950 hover:bg-amber-400"
              )}
            >
              <PlusCircle className="size-4" />
              Criar Mesa
            </Link>
            <Link
              href="/mesas"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              )}
            >
              <Compass className="size-4" />
              Explorar Mesas
            </Link>
            <Link
              href="/bazar"
              className={cn(
                buttonVariants({ variant: "ghost", size: "lg" }),
                "gap-2 text-emerald-50 hover:bg-white/10 hover:text-white"
              )}
            >
              <ShoppingBag className="size-4" />
              Abrir Bazar
            </Link>
          </div>
        </div>

        {/* Elemento decorativo sutil */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 hidden opacity-15 lg:block"
        >
          <Dice5 className="size-64 rotate-12 text-amber-200" />
        </div>
      </section>

      {/* Bloco 1: Próximas Mesas com Vagas em Manaus */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Próximas Mesas com Vagas em Manaus
            </h2>
            <p className="text-sm text-muted-foreground">
              Partidas abertas por bairro para você garantir sua vaga.
            </p>
          </div>
          <Link
            href="/mesas"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "gap-1 text-primary"
            )}
          >
            Ver todas
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {tables.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tables.map((item) => {
              const { table, hostName, approvedCount, games } = item;
              return (
                <Link
                  key={table.id}
                  href={`/mesas/${table.id}`}
                  className="group block"
                >
                  <Card className="flex h-full flex-col justify-between transition-all group-hover:border-primary/40 group-hover:shadow-sm">
                    <CardHeader className="space-y-2 pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="border-primary/30 bg-primary/5 text-primary"
                        >
                          {DIFFICULTY_LABELS[table.difficulty]}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                          <Users className="size-3.5 text-primary" />
                          {approvedCount}/{table.max_players} vagas
                        </span>
                      </div>

                      <CardTitle className="line-clamp-2 text-base font-bold transition-colors group-hover:text-primary">
                        {table.title}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-3 pt-0">
                      <div className="space-y-1 text-xs text-muted-foreground">
                        <p className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <CalendarDays className="size-3.5 text-amber-600" />
                          {formatDateTimeManaus(table.scheduled_at)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-primary" />
                          {table.neighborhood}
                        </p>
                      </div>

                      {games.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {games.slice(0, 2).map((g) => (
                            <Badge
                              key={g.id}
                              variant="secondary"
                              className="max-w-full truncate text-[11px] font-normal"
                            >
                              {g.title}
                            </Badge>
                          ))}
                          {games.length > 2 && (
                            <Badge variant="secondary" className="text-[11px]">
                              +{games.length - 2}
                            </Badge>
                          )}
                        </div>
                      )}

                      <p className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                        Anfitrião:{" "}
                        <span className="font-medium text-foreground">
                          {hostName}
                        </span>
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <Users className="mb-2 size-8 text-muted-foreground/60" />
              <p className="text-sm font-semibold text-foreground">
                Nenhuma mesa aberta agendada no momento
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Que tal reunir a galera do seu bairro para jogar hoje ou neste
                fim de semana?
              </p>
              <Link
                href="/mesas/nova"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "mt-4 gap-1.5"
                )}
              >
                <PlusCircle className="size-3.5" />
                Criar Primeira Mesa
              </Link>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Bloco 2: Líderes do Ranking (Mensal + Anual) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Líderes do Ranking
            </h2>
            <p className="text-sm text-muted-foreground">
              Destaques de {currentMonthLabel} e da temporada {currentYear}.
            </p>
          </div>
          <Link
            href="/ranking"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "gap-1 text-primary"
            )}
          >
            Ver ranking completo
            <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Top 3 Mensal */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Trophy className="size-4 text-primary" />
                Top 3 Mensal — {currentMonthLabel}/{currentYear}
              </CardTitle>
              <Badge variant="secondary">Mês Atual</Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {monthlyTop3.length > 0 ? (
                monthlyTop3.map((player) => {
                  const displayName = player.full_name || player.username;
                  return (
                    <Link
                      key={player.user_id}
                      href={`/perfil/${player.username}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold",
                            player.rank_position === 1
                              ? "bg-amber-500 text-stone-950"
                              : player.rank_position === 2
                                ? "bg-stone-300 text-stone-900"
                                : "bg-amber-800/20 text-amber-900"
                          )}
                        >
                          #{player.rank_position}
                        </span>
                        <Avatar size="sm">
                          <AvatarImage
                            src={player.avatar_url ?? undefined}
                            alt={displayName}
                          />
                          <AvatarFallback className="bg-primary/15 text-[10px] font-bold text-primary">
                            {getInitials(displayName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {displayName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            @{player.username} • {player.neighborhood}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-primary">
                          {player.total_points} pts
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {player.wins} vitória(s)
                        </p>
                      </div>
                    </Link>
                  );
                })
              ) : (
                <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                  Ainda não há pontuações registradas em {currentMonthLabel}.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top 3 Temporada Anual */}
          <Card className="border-amber-500/25">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold">
                <Trophy className="size-4 text-amber-600" />
                Top 3 Temporada {currentYear}
              </CardTitle>
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-50 text-amber-900"
              >
                Anual
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {annualTop3.length > 0 ? (
                annualTop3.map((player) => {
                  const displayName = player.full_name || player.username;
                  return (
                    <Link
                      key={player.user_id}
                      href={`/perfil/${player.username}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5 transition-colors hover:bg-muted/60"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold",
                            player.rank_position === 1
                              ? "bg-amber-500 text-stone-950"
                              : player.rank_position === 2
                                ? "bg-stone-300 text-stone-900"
                                : "bg-amber-800/20 text-amber-900"
                          )}
                        >
                          #{player.rank_position}
                        </span>
                        <Avatar size="sm">
                          <AvatarImage
                            src={player.avatar_url ?? undefined}
                            alt={displayName}
                          />
                          <AvatarFallback className="bg-amber-500/15 text-[10px] font-bold text-amber-800">
                            {getInitials(displayName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {displayName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            @{player.username} • {player.neighborhood}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-amber-700">
                          {player.total_points} pts
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {player.wins} vitória(s)
                        </p>
                      </div>
                    </Link>
                  );
                })
              ) : (
                <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                  Ainda não há pontuações registradas na temporada {currentYear}
                  .
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Bloco 3: Novidades do Bazar Manauara */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Novidades do Bazar Manauara
            </h2>
            <p className="text-sm text-muted-foreground">
              Jogos usados para compra ou troca direta entre jogadores de Manaus.
            </p>
          </div>
          <Link
            href="/bazar"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "gap-1 text-primary"
            )}
          >
            Abrir Bazar
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {bazarListings.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bazarListings.map((item) => {
              const cover =
                item.photos?.[0] ?? item.game?.cover_url ?? null;
              const title = item.game?.title ?? "Jogo de Tabuleiro";
              const neighborhood = item.seller?.neighborhood ?? "Manaus";

              return (
                <Link key={item.id} href="/bazar" className="group block">
                  <Card className="flex h-full flex-col overflow-hidden transition-all group-hover:border-primary/40 group-hover:shadow-sm">
                    <div className="relative flex h-40 w-full items-center justify-center overflow-hidden bg-muted">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cover}
                          alt={title}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <Dice5 className="size-10 text-muted-foreground" />
                      )}
                      <Badge className="absolute top-2.5 left-2.5 bg-amber-600 text-white hover:bg-amber-600">
                        {LISTING_TYPE_LABELS[item.listing_type]}
                      </Badge>
                    </div>

                    <CardContent className="flex flex-1 flex-col justify-between gap-2 pt-3 pb-4">
                      <div>
                        <h3 className="line-clamp-1 text-sm font-bold text-foreground group-hover:text-primary">
                          {title}
                        </h3>
                        <p className="mt-1 text-base font-extrabold text-primary">
                          {item.listing_type === "trade"
                            ? "Somente troca"
                            : formatBRL(item.price)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border pt-2 text-[11px] text-muted-foreground">
                        {item.condition ? (
                          <Badge variant="secondary" className="text-[10px]">
                            {item.condition}
                          </Badge>
                        ) : (
                          <span>Usado</span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3 text-primary" />
                          {neighborhood}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <ShoppingBag className="mb-2 size-8 text-muted-foreground/60" />
              <p className="text-sm font-semibold text-foreground">
                Nenhum anúncio recente no Bazar
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Tem algum board game parado na estante? Anuncie para venda ou
                troca sem frete caro!
              </p>
              <Link
                href="/bazar"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "mt-4 gap-1.5"
                )}
              >
                <ShoppingBag className="size-3.5" />
                Visitar Bazar Manauara
              </Link>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Bloco 4: Próximos Eventos e Encontrões */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Próximos Eventos e Encontrões
            </h2>
            <p className="text-sm text-muted-foreground">
              Jogatinas abertas, campeonatos e encontros presenciais pela cidade.
            </p>
          </div>
          <Link
            href="/eventos"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "gap-1 text-primary"
            )}
          >
            Ver todos os eventos
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {upcomingEvents.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {upcomingEvents.map((ev) => (
              <Link key={ev.id} href="/eventos" className="group block">
                <Card className="flex h-full flex-col overflow-hidden transition-all group-hover:border-primary/40 group-hover:shadow-sm">
                  {ev.banner_url && (
                    <div className="h-36 w-full overflow-hidden bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ev.banner_url}
                        alt={ev.title}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  )}

                  <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-4 pb-4">
                    <div className="space-y-1.5">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <CalendarDays className="size-3.5" />
                        {formatDateTimeManaus(ev.event_date)}
                      </p>
                      <h3 className="line-clamp-2 text-base font-bold text-foreground group-hover:text-primary">
                        {ev.title}
                      </h3>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {ev.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
                      <span className="truncate font-medium text-foreground">
                        {ev.venue_name}
                      </span>
                      <Badge variant="secondary" className="shrink-0 gap-1">
                        <MapPin className="size-3 text-primary" />
                        {ev.neighborhood}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <CalendarDays className="mb-2 size-8 text-muted-foreground/60" />
              <p className="text-sm font-semibold text-foreground">
                Nenhum encontrão futuro divulgado ainda
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Confira o mural de eventos para ver iniciativas de lojas, clubes
                e organizadores de Manaus.
              </p>
              <Link
                href="/eventos"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "mt-4 gap-1.5"
                )}
              >
                <CalendarDays className="size-3.5" />
                Ir para Eventos
              </Link>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
