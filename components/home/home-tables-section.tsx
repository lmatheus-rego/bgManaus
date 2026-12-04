"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Dices,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  Users,
} from "lucide-react";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { ManausMap, type ManausMapMarker } from "@/components/map/manaus-map";
import { TableSeatingDiagram } from "@/components/mesas/table-seating-diagram";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DIFFICULTY_LABELS,
  TABLE_CATEGORY_LABELS,
  TABLE_STATUS_LABELS,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { TableCategory, TableStatus } from "@/types/database";
import type { HomeTableItem } from "./types";

interface HomeTablesSectionProps {
  tables: HomeTableItem[];
  mapMarkers: ManausMapMarker[];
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

function getStatusBadgeClass(status: TableStatus): string {
  switch (status) {
    case "open":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
    case "full":
      return "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
    case "cancelled":
      return "border-destructive/40 bg-destructive/15 text-destructive";
    case "finished":
      return "border-border bg-muted text-muted-foreground";
  }
}

function getCategoryBadgeClass(category: TableCategory): string {
  switch (category) {
    case "rpg":
      return "border-violet-500/40 bg-violet-500/15 text-violet-300";
    case "both":
      return "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
    case "boardgame":
    default:
      return "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
}

export function HomeTablesSection({
  tables,
  mapMarkers,
}: HomeTablesSectionProps) {
  const [activeView, setActiveView] = useState<"mesas" | "mapa">("mesas");

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Mesas Abertas em Manaus
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Mesas de Board Games & RPG por bairro ou no mapa da cidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <div
            role="group"
            aria-label="Alternar visualização de mesas e mapa"
            className="inline-flex rounded-xl border border-border bg-card p-1"
          >
            <button
              type="button"
              onClick={() => setActiveView("mesas")}
              aria-pressed={activeView === "mesas"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                activeView === "mesas"
                  ? "bg-primary/20 text-primary shadow-xs"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <LayoutGrid className="size-3.5" />
              Mesas & Assentos
            </button>
            <button
              type="button"
              onClick={() => setActiveView("mapa")}
              aria-pressed={activeView === "mapa"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                activeView === "mapa"
                  ? "bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <MapIcon className="size-3.5" />
              Mapa de Manaus
              {mapMarkers.length > 0 && (
                <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] leading-none font-bold text-primary">
                  {mapMarkers.length}
                </span>
              )}
            </button>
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
      </div>

      {activeView === "mapa" ? (
        <ManausMap
          markers={mapMarkers}
          heightClassName="h-[420px]"
          showFilterBar
        />
      ) : tables.length > 0 ? (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {tables.map((item) => {
            const {
              table,
              hostName,
              hostAvatarUrl,
              hostAvatarPreset,
              approvedPlayers,
              approvedCount,
              pendingCount,
              games,
            } = item;
            const primaryGame = games[0] ?? null;
            const occupiedSeats = 1 + approvedCount;
            const category: TableCategory = table.category ?? "boardgame";
            const hasPublicAddress =
              table.address_visibility === "public" &&
              Boolean(table.public_address?.trim());

            return (
              <Link
                key={table.id}
                href={`/mesas/${table.id}`}
                className="group block h-full"
              >
                <Card className="flex h-full flex-col justify-between transition-all group-hover:border-primary/45 group-hover:shadow-md">
                  <CardHeader className="space-y-2 pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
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
                            "text-[11px] font-semibold",
                            getCategoryBadgeClass(category)
                          )}
                        >
                          {TABLE_CATEGORY_LABELS[category]}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="text-[11px] font-medium"
                        >
                          {DIFFICULTY_LABELS[table.difficulty]}
                        </Badge>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                        <Users className="size-3.5 text-primary" />
                        {occupiedSeats}/{table.max_players}
                      </span>
                    </div>

                    <CardTitle className="line-clamp-2 text-base font-bold transition-colors group-hover:text-primary">
                      {table.title}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-0">
                    <TableSeatingDiagram
                      compact
                      maxPlayers={table.max_players}
                      status={table.status}
                      hostName={hostName}
                      approvedPlayers={approvedPlayers}
                      approvedCount={approvedCount}
                      pendingCount={pendingCount}
                      gameCoverUrl={primaryGame?.cover_url ?? null}
                      gameTitle={primaryGame?.title ?? null}
                    />

                    <div className="space-y-2">
                      <div className="space-y-1 text-xs text-muted-foreground">
                        <p className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <CalendarDays className="size-3.5 shrink-0 text-amber-400" />
                          <span className="capitalize">
                            {formatDateTimeManaus(table.scheduled_at)}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="size-3.5 shrink-0 text-primary" />
                          <span className="truncate font-medium text-foreground/90">
                            {table.neighborhood}
                          </span>
                        </p>
                        {hasPublicAddress && (
                          <p className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-200">
                            Local público: {table.public_address}
                          </p>
                        )}
                      </div>

                      {games.length > 0 ? (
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
                            <Badge
                              variant="secondary"
                              className="text-[11px]"
                            >
                              +{games.length - 2}
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant="outline"
                            className="gap-1 border-amber-500/35 bg-amber-500/10 text-[11px] font-medium text-amber-800 dark:text-amber-200"
                          >
                            <Dices className="size-3" />
                            Jogo a decidir na hora
                          </Badge>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <PlayerAvatar
                            name={hostName}
                            avatarUrl={hostAvatarUrl}
                            avatarPreset={hostAvatarPreset}
                            size="sm"
                          />
                          <p className="truncate text-[11px] text-muted-foreground">
                            Anfitrião:{" "}
                            <span className="font-semibold text-foreground">
                              {hostName}
                            </span>
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-primary group-hover:underline">
                          Ver mesa →
                        </span>
                      </div>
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
            <Users className="mb-2 size-8 text-muted-foreground/60" />
            <p className="text-sm font-semibold text-foreground">
              Nenhuma mesa aberta no momento
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Crie uma mesa de Board Game ou RPG no seu bairro ou confira o Mapa
              de Manaus.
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
  );
}
