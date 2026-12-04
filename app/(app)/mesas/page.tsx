import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Clock,
  Dice5,
  MapPin,
  Plus,
  Users,
} from "lucide-react";
import {
  DIFFICULTY_LABELS,
  GAME_TABLE_SAFE_COLUMNS,
  MANAUS_NEIGHBORHOODS,
  TABLE_STATUS_LABELS,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type {
  Game,
  GameTableSafe,
  Profile,
  TableDifficulty,
  TableStatus,
} from "@/types/database";
import { MesasFilters } from "@/components/mesas/mesas-filters";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

interface MesasPageProps {
  searchParams: Promise<{
    bairro?: string;
    dificuldade?: string;
    jogo?: string;
    vagas?: string;
  }>;
}

type HostSummary = Pick<Profile, "id" | "username" | "full_name" | "avatar_url">;
type GameSummary = Pick<
  Game,
  "id" | "title" | "original_title" | "cover_url"
>;

interface EnrichedTable {
  table: GameTableSafe;
  host: HostSummary | null;
  games: GameSummary[];
  occupiedSeats: number;
}

function formatTableDate(isoDate: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Manaus",
  }).format(new Date(isoDate));
}

function getStatusBadgeClass(status: TableStatus): string {
  switch (status) {
    case "open":
      return "border-emerald-600/30 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300";
    case "full":
      return "border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300";
    case "cancelled":
      return "border-destructive/30 bg-destructive/10 text-destructive";
    case "finished":
      return "border-border bg-muted text-muted-foreground";
  }
}

function getDifficultyBadgeClass(difficulty: TableDifficulty): string {
  switch (difficulty) {
    case "light":
      return "border-sky-500/30 bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300";
    case "medium":
      return "border-amber-500/30 bg-amber-50/70 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200";
    case "heavy":
      return "border-rose-500/30 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300";
  }
}

function getInitials(name?: string | null, username?: string | null): string {
  const source = name || username || "BG";
  return source
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function MesasPage({ searchParams }: MesasPageProps) {
  const params = await searchParams;
  const bairroParam = params.bairro?.trim() ?? "";
  const dificuldadeParam = params.dificuldade?.trim() ?? "";
  const jogoParam = params.jogo?.trim() ?? "";
  const vagasAbertas = params.vagas === "abertas";

  const validNeighborhood = MANAUS_NEIGHBORHOODS.includes(
    bairroParam as (typeof MANAUS_NEIGHBORHOODS)[number]
  )
    ? bairroParam
    : undefined;

  const validDifficulty: TableDifficulty | undefined =
    dificuldadeParam === "light" ||
    dificuldadeParam === "medium" ||
    dificuldadeParam === "heavy"
      ? dificuldadeParam
      : undefined;

  let enrichedTables: EnrichedTable[] = [];

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (hasSupabaseEnv) {
    try {
      const supabase = await createClient();

      let query = supabase
        .from("game_tables")
        .select(GAME_TABLE_SAFE_COLUMNS)
        .order("scheduled_at", { ascending: true });

      if (validNeighborhood) {
        query = query.eq("neighborhood", validNeighborhood);
      }

      if (validDifficulty) {
        query = query.eq("difficulty", validDifficulty);
      }

      if (vagasAbertas) {
        query = query.eq("status", "open");
      }

      const { data: tablesData } = await query;
      const tables = (tablesData ?? []) as GameTableSafe[];

      if (tables.length > 0) {
        const tableIds = tables.map((t) => t.id);
        const hostIds = Array.from(new Set(tables.map((t) => t.host_id)));

        const [hostsRes, tableGamesRes, participantsRes] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, username, full_name, avatar_url")
            .in("id", hostIds),
          supabase
            .from("table_games")
            .select("table_id, game_id")
            .in("table_id", tableIds),
          supabase
            .from("table_participants")
            .select("table_id, status")
            .in("table_id", tableIds)
            .eq("status", "approved"),
        ]);

        const hostMap = new Map<string, HostSummary>();
        for (const host of hostsRes.data ?? []) {
          hostMap.set(host.id, host);
        }

        const tableGameLinks = tableGamesRes.data ?? [];
        const uniqueGameIds = Array.from(
          new Set(tableGameLinks.map((link) => link.game_id))
        );

        const gameMap = new Map<string, GameSummary>();
        if (uniqueGameIds.length > 0) {
          const { data: gamesData } = await supabase
            .from("games")
            .select("id, title, original_title, cover_url")
            .in("id", uniqueGameIds);

          for (const g of gamesData ?? []) {
            gameMap.set(g.id, g);
          }
        }

        const gamesByTable = new Map<string, GameSummary[]>();
        for (const link of tableGameLinks) {
          const game = gameMap.get(link.game_id);
          if (!game) continue;
          const list = gamesByTable.get(link.table_id) ?? [];
          list.push(game);
          gamesByTable.set(link.table_id, list);
        }

        const approvedCountByTable = new Map<string, number>();
        for (const p of participantsRes.data ?? []) {
          approvedCountByTable.set(
            p.table_id,
            (approvedCountByTable.get(p.table_id) ?? 0) + 1
          );
        }

        enrichedTables = tables.map((table) => {
          const approvedCount = approvedCountByTable.get(table.id) ?? 0;
          return {
            table,
            host: hostMap.get(table.host_id) ?? null,
            games: gamesByTable.get(table.id) ?? [],
            occupiedSeats: approvedCount + 1,
          };
        });
      }
    } catch {
      enrichedTables = [];
    }
  }

  // Filtros de busca textual (título da mesa ou jogo) e vagas abertas
  const searchLower = jogoParam.toLowerCase();
  const filteredTables = enrichedTables.filter((item) => {
    if (vagasAbertas) {
      if (
        item.table.status !== "open" ||
        item.occupiedSeats >= item.table.max_players
      ) {
        return false;
      }
    }

    if (searchLower) {
      const titleMatch = item.table.title.toLowerCase().includes(searchLower);
      const gameMatch = item.games.some(
        (g) =>
          g.title.toLowerCase().includes(searchLower) ||
          (g.original_title?.toLowerCase().includes(searchLower) ?? false)
      );
      if (!titleMatch && !gameMatch) {
        return false;
      }
    }

    return true;
  });

  // Ordenar mesas ativas primeiro, depois encerradas/canceladas
  filteredTables.sort((a, b) => {
    const aInactive =
      a.table.status === "cancelled" || a.table.status === "finished";
    const bInactive =
      b.table.status === "cancelled" || b.table.status === "finished";
    if (aInactive !== bInactive) return aInactive ? 1 : -1;
    const timeA = new Date(a.table.scheduled_at).getTime();
    const timeB = new Date(b.table.scheduled_at).getTime();
    return aInactive ? timeB - timeA : timeA - timeB;
  });

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Mesas Presenciais em Manaus
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Encontre partidas abertas perto do seu bairro ou organize a próxima
            jogatina da comunidade.
          </p>
        </div>
        <Link
          href="/mesas/nova"
          className={buttonVariants({ className: "gap-1.5 self-start sm:self-auto" })}
        >
          <Plus className="size-4" />
          Nova Mesa
        </Link>
      </div>

      {/* Filtros */}
      <Suspense fallback={<div className="h-20 rounded-xl border border-border bg-card" />}>
        <MesasFilters
          initialNeighborhood={validNeighborhood ?? "all"}
          initialDifficulty={validDifficulty ?? "all"}
          initialQuery={jogoParam}
          initialOpenOnly={vagasAbertas}
        />
      </Suspense>

      {/* Listagem */}
      {filteredTables.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Dice5 className="size-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Nenhuma mesa encontrada
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Não encontramos mesas com os filtros atuais. Tente limpar os
                filtros ou crie uma nova mesa agora mesmo!
              </p>
            </div>
            <Link
              href="/mesas/nova"
              className={buttonVariants({ size: "sm", className: "mt-2 gap-1.5" })}
            >
              <Plus className="size-4" />
              Criar primeira mesa
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTables.map(({ table, host, games, occupiedSeats }) => {
            const seatsPercent = Math.min(
              100,
              Math.round((occupiedSeats / table.max_players) * 100)
            );
            const visibleGames = games.slice(0, 3);
            const extraGamesCount = Math.max(0, games.length - 3);

            return (
              <Card
                key={table.id}
                className="flex flex-col justify-between transition-shadow hover:shadow-md"
              >
                <div>
                  <CardHeader className="gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={getStatusBadgeClass(table.status)}
                      >
                        {TABLE_STATUS_LABELS[table.status]}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={getDifficultyBadgeClass(table.difficulty)}
                      >
                        {DIFFICULTY_LABELS[table.difficulty]}
                      </Badge>
                    </div>
                    <CardTitle className="line-clamp-2 text-lg leading-snug font-semibold">
                      <Link
                        href={`/mesas/${table.id}`}
                        className="hover:text-primary hover:underline"
                      >
                        {table.title}
                      </Link>
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {/* Jogos vinculados */}
                    {games.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                          Jogos previstos
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {visibleGames.map((game) => (
                            <div
                              key={game.id}
                              className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-muted/40 py-0.5 pr-2 pl-1"
                            >
                              <div className="flex size-5 shrink-0 items-center justify-center overflow-hidden rounded bg-card">
                                {game.cover_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={game.cover_url}
                                    alt={game.title}
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  <Dice5 className="size-3 text-muted-foreground" />
                                )}
                              </div>
                              <span className="max-w-36 truncate text-xs font-medium text-foreground">
                                {game.title}
                              </span>
                            </div>
                          ))}
                          {extraGamesCount > 0 && (
                            <Badge variant="secondary" className="text-[11px]">
                              +{extraGamesCount}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Metadados: Bairro, Data, Duração */}
                    <div className="space-y-1.5 text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <MapPin className="size-4 shrink-0 text-primary" />
                        <span className="truncate font-medium text-foreground">
                          {table.neighborhood}
                        </span>
                        <span className="text-xs">• Manaus</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CalendarClock className="size-4 shrink-0 text-primary" />
                        <span className="capitalize">
                          {formatTableDate(table.scheduled_at)}
                        </span>
                      </div>
                      {table.estimated_duration_minutes && (
                        <div className="flex items-center gap-2">
                          <Clock className="size-4 shrink-0 text-muted-foreground" />
                          <span>
                            Duração est.: {table.estimated_duration_minutes} min
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Vagas */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <Users className="size-3.5 text-primary" />
                          {occupiedSeats}/{table.max_players} jogadores
                        </span>
                        <span className="text-muted-foreground">
                          {Math.max(0, table.max_players - occupiedSeats)}{" "}
                          {table.max_players - occupiedSeats === 1
                            ? "vaga livre"
                            : "vagas livres"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            occupiedSeats >= table.max_players
                              ? "bg-amber-500"
                              : "bg-primary"
                          )}
                          style={{ width: `${seatsPercent}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="mt-4 justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar size="sm">
                      <AvatarImage
                        src={host?.avatar_url ?? undefined}
                        alt={host?.username ?? "Anfitrião"}
                      />
                      <AvatarFallback>
                        {getInitials(host?.full_name, host?.username)}
                      </AvatarFallback>
                    </Avatar>
                    {host?.username ? (
                      <Link
                        href={`/perfil/${host.username}`}
                        className="truncate text-xs font-medium text-muted-foreground hover:text-primary hover:underline"
                      >
                        @{host.username}
                      </Link>
                    ) : (
                      <span className="truncate text-xs text-muted-foreground">
                        Anfitrião
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/mesas/${table.id}`}
                    className={buttonVariants({ size: "sm", variant: "outline" })}
                  >
                    Ver mesa
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
