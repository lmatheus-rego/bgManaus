"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Clock,
  Dice5,
  EyeOff,
  Globe,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  MapPin,
  Plus,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import {
  DIFFICULTY_LABELS,
  TABLE_STATUS_LABELS,
  getNeighborhoodCoords,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type {
  Game,
  GameTableSafe,
  Profile,
  TableCategory,
  TableDifficulty,
  TableStatus,
} from "@/types/database";
import { ManausMap, type ManausMapMarker } from "@/components/map/manaus-map";
import {
  TableSeatingDiagram,
  type SeatingPlayer,
} from "@/components/mesas/table-seating-diagram";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type MesaHostSummary = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url"
>;

export type MesaGameSummary = Pick<
  Game,
  "id" | "title" | "original_title" | "cover_url"
>;

export interface EnrichedMesaTable {
  table: GameTableSafe;
  host: MesaHostSummary | null;
  games: MesaGameSummary[];
  approvedPlayers: SeatingPlayer[];
  approvedCount: number;
  pendingCount: number;
  occupiedSeats: number;
}

interface MesasViewProps {
  tables: EnrichedMesaTable[];
}

const CATEGORY_SHORT_LABELS: Record<TableCategory, string> = {
  boardgame: "Board Game",
  rpg: "RPG de Mesa",
  both: "BG & RPG",
};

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
      return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    case "full":
      return "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300";
    case "cancelled":
      return "border-destructive/40 bg-destructive/15 text-red-300";
    case "finished":
      return "border-border bg-muted text-muted-foreground";
  }
}

function getDifficultyBadgeClass(difficulty: TableDifficulty): string {
  switch (difficulty) {
    case "light":
      return "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300";
    case "medium":
      return "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:text-amber-200";
    case "heavy":
      return "border-rose-500/35 bg-rose-500/15 text-rose-700 dark:text-rose-300";
  }
}

function getCategoryBadgeClass(category: TableCategory): string {
  switch (category) {
    case "rpg":
      return "border-purple-500/40 bg-purple-500/15 text-purple-700 dark:text-purple-300";
    case "both":
      return "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200";
    case "boardgame":
    default:
      return "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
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

export function MesasView({ tables }: MesasViewProps) {
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");

  const mapMarkers: ManausMapMarker[] = useMemo(() => {
    return tables.map(({ table, games, occupiedSeats }) => {
      const fallback = getNeighborhoodCoords(table.neighborhood);
      const lat = table.latitude ?? fallback.lat;
      const lng = table.longitude ?? fallback.lng;
      const category: TableCategory = table.category ?? "boardgame";
      const firstGame =
        games[0]?.title ??
        (games.length === 0 ? "Jogo a decidir na hora" : undefined);
      const freeSeats = Math.max(0, table.max_players - occupiedSeats);

      const addressLabel =
        table.address_visibility === "public" && table.public_address
          ? `${table.neighborhood} — ${table.public_address}`
          : table.address_visibility === "neighborhood_only"
            ? `${table.neighborhood} (apenas bairro)`
            : `${table.neighborhood} (endereço após aprovação)`;

      const subtitleParts = [
        firstGame,
        formatTableDate(table.scheduled_at),
        `${occupiedSeats}/${table.max_players} jog.${
          table.status === "open" && freeSeats > 0
            ? ` • ${freeSeats} ${freeSeats === 1 ? "vaga" : "vagas"}`
            : ""
        }`,
      ].filter(Boolean);

      return {
        id: table.id,
        kind: "table",
        title: table.title,
        subtitle: subtitleParts.join(" • "),
        neighborhood: table.neighborhood,
        addressLabel,
        lat,
        lng,
        href: `/mesas/${table.id}`,
        badgeText: `${TABLE_STATUS_LABELS[table.status]} • ${CATEGORY_SHORT_LABELS[category]} • ${DIFFICULTY_LABELS[table.difficulty]}`,
      };
    });
  }, [tables]);

  return (
    <div className="space-y-4">
      {/* Barra de alternância Grade / Mapa */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/70 px-4 py-2.5">
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">
          {tables.length === 0
            ? "Nenhuma mesa nos filtros atuais"
            : tables.length === 1
              ? "1 mesa encontrada"
              : `${tables.length} mesas encontradas`}
        </p>

        <div
          role="tablist"
          aria-label="Modo de visualização das mesas"
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/70 p-1"
        >
          <Button
            type="button"
            role="tab"
            aria-selected={viewMode === "grid"}
            variant={viewMode === "grid" ? "default" : "ghost"}
            size="xs"
            onClick={() => setViewMode("grid")}
            className="gap-1.5"
          >
            <LayoutGrid className="size-3.5" />
            Grade
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={viewMode === "map"}
            variant={viewMode === "map" ? "default" : "ghost"}
            size="xs"
            onClick={() => setViewMode("map")}
            className="gap-1.5"
          >
            <MapIcon className="size-3.5" />
            Mapa de Manaus
          </Button>
        </div>
      </div>

      {viewMode === "map" ? (
        <div className="space-y-2">
          <ManausMap markers={mapMarkers} heightClassName="h-[460px]" />
          <p className="text-xs text-muted-foreground">
            {tables.length === 0
              ? "Nenhuma mesa nos filtros atuais. Explore o mapa ou crie uma nova mesa."
              : "Endereços privados aparecem aproximados pelo bairro. Clique no pino para ver detalhes."}
          </p>
        </div>
      ) : tables.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Dice5 className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Nenhuma mesa encontrada
              </h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                Ajuste os filtros ou crie uma nova mesa agora.
              </p>
            </div>
            <Link
              href="/mesas/nova"
              className={buttonVariants({
                size: "sm",
                className: "mt-1 gap-1.5",
              })}
            >
              <Plus className="size-4" />
              Criar mesa
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tables.map(
            ({
              table,
              host,
              games,
              approvedPlayers,
              approvedCount,
              pendingCount,
              occupiedSeats,
            }) => {
              const seatsPercent = Math.min(
                100,
                Math.round((occupiedSeats / table.max_players) * 100)
              );
              const visibleGames = games.slice(0, 3);
              const extraGamesCount = Math.max(0, games.length - 3);
              const hostDisplayName =
                host?.full_name || host?.username || "Anfitrião";
              const primaryGame = games[0];
              const category: TableCategory = table.category ?? "boardgame";

              return (
                <Card
                  key={table.id}
                  className="flex flex-col justify-between transition-shadow hover:border-primary/40 hover:shadow-md"
                >
                  <div>
                    <CardHeader className="gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={getStatusBadgeClass(table.status)}
                        >
                          {TABLE_STATUS_LABELS[table.status]}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "gap-1",
                            getCategoryBadgeClass(category)
                          )}
                        >
                          {category === "rpg" ? (
                            <Swords className="size-3" />
                          ) : (
                            <Dice5 className="size-3" />
                          )}
                          {CATEGORY_SHORT_LABELS[category]}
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

                    <CardContent className="space-y-3.5">
                      <TableSeatingDiagram
                        compact
                        maxPlayers={table.max_players}
                        status={table.status}
                        hostName={hostDisplayName}
                        approvedPlayers={approvedPlayers}
                        approvedCount={approvedCount}
                        pendingCount={pendingCount}
                        gameCoverUrl={primaryGame?.cover_url}
                        gameTitle={primaryGame?.title ?? "A decidir na hora"}
                      />

                      {games.length > 0 ? (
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
                      ) : (
                        <div>
                          <Badge
                            variant="outline"
                            className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                          >
                            <Sparkles className="size-3 text-amber-400" />
                            Jogo a decidir na hora
                          </Badge>
                        </div>
                      )}

                      <div className="space-y-1.5 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <MapPin className="size-4 shrink-0 text-primary" />
                          <span className="truncate font-medium text-foreground">
                            {table.neighborhood}
                          </span>
                          <span className="text-xs">• Manaus</span>
                        </div>

                        {table.address_visibility === "public" &&
                        table.public_address ? (
                          <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                            <Globe className="mt-0.5 size-3.5 shrink-0" />
                            <span className="line-clamp-1">
                              {table.public_address}
                            </span>
                          </div>
                        ) : table.address_visibility === "neighborhood_only" ? (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <EyeOff className="size-3.5 shrink-0 text-amber-400/90" />
                            <span>Apenas bairro</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Lock className="size-3.5 shrink-0 text-amber-400/90" />
                            <span>Endereço após aprovação</span>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <CalendarClock className="size-4 shrink-0 text-primary" />
                          <span className="capitalize">
                            {formatTableDate(table.scheduled_at)}
                          </span>
                        </div>
                        {table.estimated_duration_minutes && (
                          <div className="flex items-center gap-2 text-xs">
                            <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                            <span>{table.estimated_duration_minutes} min</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <Users className="size-3.5 text-primary" />
                            {occupiedSeats}/{table.max_players} jogadores
                          </span>
                          <span className="text-muted-foreground">
                            {Math.max(0, table.max_players - occupiedSeats)}{" "}
                            {table.max_players - occupiedSeats === 1
                              ? "vaga"
                              : "vagas"}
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
                      className={buttonVariants({
                        size: "sm",
                        variant: "outline",
                      })}
                    >
                      Ver mesa
                    </Link>
                  </CardFooter>
                </Card>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
