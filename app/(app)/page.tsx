import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Compass,
  Dice5,
  ExternalLink,
  MapPin,
  PlusCircle,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { HomeRankingCard } from "@/components/home/home-ranking-card";
import { HomeTablesSection } from "@/components/home/home-tables-section";
import type { HomeRankingPlayer, HomeTableItem } from "@/components/home/types";
import { VENUE_SERVICE_BADGES } from "@/components/lugares/venue-helpers";
import type { ManausMapMarker } from "@/components/map/manaus-map";
import type { SeatingPlayer } from "@/components/mesas/table-seating-diagram";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatBRL,
  GAME_TABLE_BASE_COLUMNS,
  GAME_TABLE_SAFE_COLUMNS,
  getNeighborhoodCoords,
  LISTING_TYPE_LABELS,
  MONTHS_PT,
  TABLE_STATUS_LABELS,
  VENUE_SERVICE_LABELS,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type {
  AnnualIndividualRanking,
  CommunityEvent,
  GameTableSafe,
  ListingType,
  MonthlyIndividualRanking,
  ParticipantStatus,
  Venue,
} from "@/types/database";

export const dynamic = "force-dynamic";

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

interface ParticipantRow {
  table_id: string;
  user_id: string;
  status: ParticipantStatus;
}

interface ProfileSummaryRow {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
}

async function fetchHomeTables(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<GameTableSafe[]> {
  const resFull = await supabase
    .from("game_tables")
    .select(`${GAME_TABLE_SAFE_COLUMNS}, category, decide_on_spot`)
    .in("status", ["open", "full"])
    .order("scheduled_at", { ascending: false })
    .limit(12)
    .returns<GameTableSafe[]>();

  if (!resFull.error && resFull.data) {
    return resFull.data;
  }

  const resSafe = await supabase
    .from("game_tables")
    .select(GAME_TABLE_SAFE_COLUMNS)
    .in("status", ["open", "full"])
    .order("scheduled_at", { ascending: false })
    .limit(12)
    .returns<GameTableSafe[]>();

  if (!resSafe.error && resSafe.data) {
    return resSafe.data.map((t) => ({
      ...t,
      category: t.category ?? "boardgame",
      decide_on_spot: t.decide_on_spot ?? false,
    }));
  }

  const resBase = await supabase
    .from("game_tables")
    .select(GAME_TABLE_BASE_COLUMNS)
    .in("status", ["open", "full"])
    .order("scheduled_at", { ascending: false })
    .limit(12);

  return (resBase.data ?? []).map((t) => ({
    ...t,
    address_visibility: "approved",
    public_address: null,
    latitude: null,
    longitude: null,
    category: "boardgame",
    decide_on_spot: false,
  }));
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

function getEventDayMonthManaus(isoDate: string): {
  day: string;
  monthShort: string;
} {
  try {
    const date = new Date(isoDate);
    const day = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      timeZone: "America/Manaus",
    }).format(date);
    const monthShort = new Intl.DateTimeFormat("pt-BR", {
      month: "short",
      timeZone: "America/Manaus",
    })
      .format(date)
      .replace(".", "")
      .toUpperCase();
    return { day, monthShort };
  } catch {
    return { day: "--", monthShort: "EVT" };
  }
}

function sortTablesUpcomingFirst(tables: GameTableSafe[]): GameTableSafe[] {
  const nowMs = Date.now();
  const upcoming = tables
    .filter((t) => new Date(t.scheduled_at).getTime() >= nowMs)
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );
  const recent = tables
    .filter((t) => new Date(t.scheduled_at).getTime() < nowMs)
    .sort(
      (a, b) =>
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime()
    );
  return [...upcoming, ...recent];
}

async function loadPortalHomeData() {
  const { year: currentYear, month: currentMonth } =
    getManausCurrentYearMonth();

  const emptyState = {
    upcomingEvents: [] as CommunityEvent[],
    tables: [] as HomeTableItem[],
    allTablesForMap: [] as HomeTableItem[],
    monthlyTop5: [] as HomeRankingPlayer[],
    annualTop5: [] as HomeRankingPlayer[],
    bazarListings: [] as BazarListingPreview[],
    featuredVenues: [] as Venue[],
    allApprovedVenues: [] as Venue[],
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
      eventsRes,
      tablesList,
      monthlyRankingRes,
      annualRankingRes,
      bazarRes,
      venuesRes,
    ] = await Promise.all([
      supabase
        .from("events")
        .select("*")
        .gte("event_date", nowIso)
        .order("event_date", { ascending: true })
        .limit(8),
      fetchHomeTables(supabase),
      supabase
        .from("v_monthly_individual_ranking")
        .select("*")
        .eq("year", currentYear)
        .eq("month", currentMonth)
        .order("rank_position", { ascending: true })
        .limit(5),
      supabase
        .from("v_annual_individual_ranking")
        .select("*")
        .eq("year", currentYear)
        .order("rank_position", { ascending: true })
        .limit(5),
      supabase
        .from("user_games")
        .select(
          "id, listing_type, price, condition, photos, game:games(id, title, cover_url), seller:profiles(id, username, full_name, neighborhood)"
        )
        .neq("listing_type", "none")
        .order("updated_at", { ascending: false })
        .limit(4),
      supabase
        .from("venues")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false }),
    ]);

    const rawTables = sortTablesUpcomingFirst(tablesList);
    const monthlyRows = (monthlyRankingRes.data ??
      []) as MonthlyIndividualRanking[];
    const annualRows = (annualRankingRes.data ??
      []) as AnnualIndividualRanking[];

    let enrichedTables: HomeTableItem[] = [];
    const tableIds = rawTables.map((t) => t.id);

    const [tableGamesRes, participantsRes] =
      tableIds.length > 0
        ? await Promise.all([
            supabase
              .from("table_games")
              .select("table_id, game:games(id, title, cover_url)")
              .in("table_id", tableIds),
            supabase
              .from("table_participants")
              .select("table_id, user_id, status")
              .in("table_id", tableIds)
              .in("status", ["approved", "pending"]),
          ])
        : [{ data: [] }, { data: [] }];

    const participantRows = (participantsRes.data ?? []) as ParticipantRow[];
    const profileIdsSet = new Set<string>();

    for (const t of rawTables) {
      profileIdsSet.add(t.host_id);
    }
    for (const p of participantRows) {
      if (p.status === "approved") {
        profileIdsSet.add(p.user_id);
      }
    }
    for (const r of monthlyRows) {
      profileIdsSet.add(r.user_id);
    }
    for (const r of annualRows) {
      profileIdsSet.add(r.user_id);
    }

    const profileIds = Array.from(profileIdsSet);
    const profileMap = new Map<string, ProfileSummaryRow>();

    if (profileIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url, avatar_preset")
        .in("id", profileIds);

      for (const p of (profilesData ?? []) as ProfileSummaryRow[]) {
        profileMap.set(p.id, p);
      }
    }

    if (rawTables.length > 0) {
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

      const approvedByTable = new Map<string, SeatingPlayer[]>();
      const approvedCountByTable = new Map<string, number>();
      const pendingCountByTable = new Map<string, number>();

      for (const row of participantRows) {
        if (row.status === "approved") {
          approvedCountByTable.set(
            row.table_id,
            (approvedCountByTable.get(row.table_id) ?? 0) + 1
          );
          const profile = profileMap.get(row.user_id);
          const list = approvedByTable.get(row.table_id) ?? [];
          list.push({
            name: profile?.full_name || profile?.username || "Jogador",
            username: profile?.username ?? null,
          });
          approvedByTable.set(row.table_id, list);
        } else if (row.status === "pending") {
          pendingCountByTable.set(
            row.table_id,
            (pendingCountByTable.get(row.table_id) ?? 0) + 1
          );
        }
      }

      enrichedTables = rawTables.map((table) => {
        const host = profileMap.get(table.host_id);
        return {
          table,
          hostName: host?.full_name || host?.username || "Anfitrião",
          hostUsername: host?.username ?? null,
          hostAvatarUrl: host?.avatar_url ?? null,
          hostAvatarPreset: host?.avatar_preset ?? null,
          approvedPlayers: approvedByTable.get(table.id) ?? [],
          approvedCount: approvedCountByTable.get(table.id) ?? 0,
          pendingCount: pendingCountByTable.get(table.id) ?? 0,
          games: gamesByTable.get(table.id) ?? [],
        };
      });
    }

    const monthlyTop5: HomeRankingPlayer[] = monthlyRows.map((row) => {
      const prof = profileMap.get(row.user_id);
      return {
        userId: row.user_id,
        username: row.username,
        displayName: row.full_name || row.username,
        avatarUrl: row.avatar_url,
        avatarPreset: prof?.avatar_preset ?? null,
        neighborhood: row.neighborhood,
        totalPoints: row.total_points,
        wins: row.wins,
        rankPosition: row.rank_position,
      };
    });

    const annualTop5: HomeRankingPlayer[] = annualRows.map((row) => {
      const prof = profileMap.get(row.user_id);
      return {
        userId: row.user_id,
        username: row.username,
        displayName: row.full_name || row.username,
        avatarUrl: row.avatar_url,
        avatarPreset: prof?.avatar_preset ?? null,
        neighborhood: row.neighborhood,
        totalPoints: row.total_points,
        wins: row.wins,
        rankPosition: row.rank_position,
      };
    });

    const allEvents = (eventsRes.data ?? []) as CommunityEvent[];
    const allApprovedVenues = (venuesRes.data ?? []) as Venue[];

    return {
      upcomingEvents: allEvents,
      tables: enrichedTables.slice(0, 6),
      allTablesForMap: enrichedTables,
      monthlyTop5,
      annualTop5,
      bazarListings: (bazarRes.data ?? []) as unknown as BazarListingPreview[],
      featuredVenues: allApprovedVenues.slice(0, 4),
      allApprovedVenues,
      currentYear,
      currentMonth,
    };
  } catch {
    return emptyState;
  }
}

export default async function DashboardHomePage() {
  const {
    upcomingEvents,
    tables,
    allTablesForMap,
    monthlyTop5,
    annualTop5,
    bazarListings,
    featuredVenues,
    allApprovedVenues,
    currentYear,
    currentMonth,
  } = await loadPortalHomeData();

  const currentMonthLabel =
    MONTHS_PT.find((m) => m.value === currentMonth)?.label ?? "Mês Atual";

  const highlightedEvents = upcomingEvents.slice(0, 3);

  // Construção dos marcadores combinados para o Mapa de Manaus
  const mapMarkers: ManausMapMarker[] = [
    ...allTablesForMap.map((item): ManausMapMarker => {
      const fallback = getNeighborhoodCoords(item.table.neighborhood);
      const occupied = 1 + item.approvedCount;
      const publicAddr =
        item.table.address_visibility === "public" &&
        item.table.public_address?.trim()
          ? item.table.public_address.trim()
          : null;

      return {
        id: `table-${item.table.id}`,
        kind: "table",
        title: item.table.title,
        subtitle: `${formatDateTimeManaus(item.table.scheduled_at)} • ${occupied}/${item.table.max_players} assentos`,
        neighborhood: item.table.neighborhood,
        addressLabel: publicAddr,
        lat: item.table.latitude ?? fallback.lat,
        lng: item.table.longitude ?? fallback.lng,
        href: `/mesas/${item.table.id}`,
        badgeText: `Mesa${item.table.category === "rpg" ? " RPG" : item.table.category === "both" ? " BG & RPG" : ""} • ${TABLE_STATUS_LABELS[item.table.status]}`,
      };
    }),
    ...upcomingEvents.map((ev): ManausMapMarker => {
      const coords = getNeighborhoodCoords(ev.neighborhood);
      return {
        id: `event-${ev.id}`,
        kind: "event",
        title: ev.title,
        subtitle: formatDateTimeManaus(ev.event_date),
        neighborhood: ev.neighborhood,
        addressLabel: `${ev.venue_name} — ${ev.address}`,
        lat: coords.lat,
        lng: coords.lng,
        href: "/eventos",
        badgeText: "Evento Presencial",
      };
    }),
    ...allApprovedVenues.map((venue): ManausMapMarker => {
      const fallback = getNeighborhoodCoords(venue.neighborhood);
      const servicesLabel = venue.services
        .map(
          (s) =>
            VENUE_SERVICE_LABELS[s as keyof typeof VENUE_SERVICE_LABELS] ?? s
        )
        .join(" • ");

      return {
        id: `venue-${venue.id}`,
        kind: "venue",
        title: venue.name,
        subtitle: servicesLabel || venue.neighborhood,
        neighborhood: venue.neighborhood,
        addressLabel: venue.address,
        lat: venue.latitude ?? fallback.lat,
        lng: venue.longitude ?? fallback.lng,
        href: "/lugares",
        badgeText: "Lugar / Luderia",
      };
    }),
  ];

  return (
    <div className="space-y-8">
      {/* Banner Hero Compacto Regional (Encontro das Águas + Textura Marajoara) */}
      <section className="bg-encontro-aguas relative overflow-hidden rounded-2xl border border-primary/25 p-5 shadow-md sm:p-7">
        <div
          aria-hidden="true"
          className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-90"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-mesa-aberta.png"
              alt="Mesa Aberta Manaus"
              className="size-20 shrink-0 object-contain drop-shadow-lg sm:size-24"
            />
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200">
                <Sparkles className="size-3.5" />
                Mesa Aberta Manaus • Board Games &amp; RPG
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Mesas presenciais de Board Games &amp; RPG em Manaus.
              </h1>

              <p className="text-sm leading-relaxed text-emerald-100/90">
                Encontre mesas abertas por bairro, acompanhe o ranking LABG,
                negocie no Bazar e descubra luderias na cidade.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:max-w-md lg:justify-end">
            <Link
              href="/mesas/nova"
              className={cn(
                buttonVariants({ size: "default" }),
                "gap-1.5 bg-amber-500 font-bold text-stone-950 hover:bg-amber-400"
              )}
            >
              <PlusCircle className="size-4" />
              Criar Mesa
            </Link>
            <Link
              href="/mesas"
              className={cn(
                buttonVariants({ variant: "outline", size: "default" }),
                "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              )}
            >
              <Compass className="size-4 text-emerald-300" />
              Ver Mesas
            </Link>
            <Link
              href="/bazar"
              className={cn(
                buttonVariants({ variant: "outline", size: "default" }),
                "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              )}
            >
              <ShoppingBag className="size-4 text-amber-300" />
              Bazar Manauara
            </Link>
            <Link
              href="/lugares"
              className={cn(
                buttonVariants({ variant: "outline", size: "default" }),
                "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              )}
            >
              <Store className="size-4 text-sky-300" />
              Lugares em Manaus
            </Link>
          </div>
        </div>
      </section>

      {/* Seção 1 (Destaque Principal): Próximos Eventos Presenciais */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Próximos Eventos
            </h2>
            <p className="text-sm text-muted-foreground">
              Encontrões, sessões de RPG e etapas LABG em Manaus.
            </p>
          </div>
          <Link
            href="/eventos"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "gap-1 text-primary"
            )}
          >
            Ir para Eventos
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {highlightedEvents.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {highlightedEvents.map((ev) => {
              const { day, monthShort } = getEventDayMonthManaus(ev.event_date);
              return (
                <Card
                  key={ev.id}
                  className="group flex flex-col justify-between overflow-hidden border-border transition-all hover:border-amber-500/40 hover:shadow-md"
                >
                  <div>
                    <div className="relative h-40 w-full overflow-hidden bg-muted">
                      {ev.banner_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ev.banner_url}
                          alt={ev.title}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="bg-encontro-aguas relative flex size-full items-center justify-center">
                          <div
                            aria-hidden="true"
                            className="bg-marajoara-subtle absolute inset-0"
                          />
                          <CalendarDays className="relative z-10 size-10 text-amber-700/75 dark:text-amber-300/75" />
                        </div>
                      )}

                      <div className="absolute top-2.5 left-2.5 flex flex-col items-center rounded-xl border border-border/80 bg-card/95 px-2.5 py-1 text-center shadow-sm backdrop-blur-xs">
                        <span className="text-base leading-none font-extrabold text-primary">
                          {day}
                        </span>
                        <span className="mt-0.5 text-[10px] font-bold text-muted-foreground">
                          {monthShort}
                        </span>
                      </div>

                      <Badge
                        variant="secondary"
                        className="absolute top-2.5 right-2.5 border border-border/80 bg-card/95 text-foreground backdrop-blur-xs"
                      >
                        <MapPin className="size-3 text-primary" />
                        {ev.neighborhood}
                      </Badge>
                    </div>

                    <CardContent className="space-y-2.5 pt-4 pb-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <Clock className="size-3.5 shrink-0" />
                        <span className="capitalize">
                          {formatDateTimeManaus(ev.event_date)}
                        </span>
                      </p>

                      <h3 className="line-clamp-2 text-base font-bold leading-snug text-foreground group-hover:text-primary">
                        {ev.title}
                      </h3>

                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {ev.description}
                      </p>

                      <div className="rounded-lg border border-border/80 bg-muted/40 px-2.5 py-2 text-xs">
                        <p className="truncate font-semibold text-foreground">
                          {ev.venue_name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {ev.address} • {ev.neighborhood}
                        </p>
                      </div>
                    </CardContent>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-4 pt-2 pb-4">
                    <Link
                      href="/eventos"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "flex-1 gap-1.5"
                      )}
                    >
                      Ver no Mural
                      <ArrowRight className="size-3.5" />
                    </Link>
                    {ev.external_link && (
                      <a
                        href={ev.external_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Link externo de ${ev.title}`}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "icon-sm" }),
                          "border border-border"
                        )}
                      >
                        <ExternalLink className="size-3.5 text-amber-700 dark:text-amber-300" />
                      </a>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-10 text-center">
              <CalendarDays className="mb-2 size-8 text-muted-foreground/60" />
              <p className="text-sm font-semibold text-foreground">
                Nenhum evento futuro cadastrado no momento
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Confira o mural ou divulgue encontrões de Board Games & RPG em
                Manaus.
              </p>
              <Link
                href="/eventos"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "mt-4 gap-1.5"
                )}
              >
                <CalendarDays className="size-3.5" />
                Abrir Mural de Eventos
              </Link>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Seção 2 (Interativa): Mesas & Assentos vs Mapa de Manaus */}
      <HomeTablesSection tables={tables} mapMarkers={mapMarkers} />

      {/* Seção 3 (Grid Portal 2 Colunas estilo Ludopedia) */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Coluna Principal (Esquerda ~2/3) */}
        <div className="space-y-8 lg:col-span-8">
          {/* Bloco A: Últimos Itens do Bazar Manauara */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  Bazar Manauara
                </h2>
                <p className="text-sm text-muted-foreground">
                  Compra e troca local de Board Games & RPG sem frete.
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
              <div className="grid gap-3 sm:grid-cols-2">
                {bazarListings.map((item) => {
                  const cover =
                    item.photos?.[0] ?? item.game?.cover_url ?? null;
                  const title = item.game?.title ?? "Jogo de Tabuleiro";
                  const neighborhood = item.seller?.neighborhood ?? "Manaus";

                  return (
                    <Link key={item.id} href="/bazar" className="group block">
                      <Card className="flex h-full flex-row items-stretch overflow-hidden border-border transition-all group-hover:border-primary/45 group-hover:shadow-sm">
                        <div className="relative flex w-28 shrink-0 items-center justify-center overflow-hidden bg-muted sm:w-32">
                          {cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={cover}
                              alt={title}
                              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <Dice5 className="size-8 text-muted-foreground" />
                          )}
                          <Badge
                            className={cn(
                              "absolute top-2 left-2 px-1.5 py-0 text-[10px] font-bold",
                              item.listing_type === "trade"
                                ? "bg-amber-600 text-white"
                                : item.listing_type === "both"
                                  ? "bg-amber-500 text-stone-950"
                                  : "bg-primary text-primary-foreground"
                            )}
                          >
                            {LISTING_TYPE_LABELS[item.listing_type]}
                          </Badge>
                        </div>

                        <CardContent className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
                          <div>
                            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-foreground group-hover:text-primary">
                              {title}
                            </h3>
                            <p className="mt-1 text-sm font-extrabold text-primary">
                              {item.listing_type === "trade"
                                ? "Somente troca"
                                : formatBRL(item.price)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/80 pt-2 text-[11px] text-muted-foreground">
                            {item.condition ? (
                              <Badge
                                variant="secondary"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {item.condition}
                              </Badge>
                            ) : (
                              <span>Usado</span>
                            )}
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="size-3 shrink-0 text-primary" />
                              <span className="truncate">{neighborhood}</span>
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
                <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                  <ShoppingBag className="mb-2 size-7 text-muted-foreground/60" />
                  <p className="text-sm font-semibold text-foreground">
                    Nenhum anúncio ativo no Bazar no momento
                  </p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    Tem board game ou livro de RPG parado na estante? Anuncie
                    para venda ou troca em Manaus.
                  </p>
                  <Link
                    href="/bazar"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "mt-3 gap-1.5"
                    )}
                  >
                    <ShoppingBag className="size-3.5" />
                    Anunciar no Bazar
                  </Link>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Bloco B: Lugares para Jogar, Comprar e Alugar em Manaus */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  Lugares & Luderias
                </h2>
                <p className="text-sm text-muted-foreground">
                  Lojas, aluguel e espaços para Board Games & RPG em Manaus.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/lugares"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "gap-1.5 text-xs"
                  )}
                >
                  <PlusCircle className="size-3.5 text-primary" />
                  Sugerir Espaço
                </Link>
                <Link
                  href="/lugares"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "gap-1 text-primary"
                  )}
                >
                  Ver todos
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>

            {featuredVenues.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {featuredVenues.map((venue) => (
                  <Link key={venue.id} href="/lugares" className="group block">
                    <Card className="flex h-full flex-col justify-between overflow-hidden border-border transition-all group-hover:border-sky-500/45 group-hover:shadow-sm">
                      <div>
                        <div className="relative h-32 w-full overflow-hidden bg-muted">
                          {venue.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={venue.image_url}
                              alt={venue.name}
                              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="bg-encontro-aguas flex size-full items-center justify-center">
                              <Store className="size-9 text-sky-700/80 dark:text-sky-300/80" />
                            </div>
                          )}

                          <Badge
                            variant="secondary"
                            className="absolute top-2.5 right-2.5 border border-border/80 bg-card/95 text-foreground backdrop-blur-xs"
                          >
                            <MapPin className="size-3 text-sky-400" />
                            {venue.neighborhood}
                          </Badge>
                        </div>

                        <CardContent className="space-y-2.5 pt-3.5 pb-4">
                          <div>
                            <h3 className="line-clamp-1 text-base font-bold text-foreground group-hover:text-primary">
                              {venue.name}
                            </h3>
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {venue.description}
                            </p>
                          </div>

                          {venue.services.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {venue.services.map((service) => {
                                const config =
                                  VENUE_SERVICE_BADGES[
                                    service as keyof typeof VENUE_SERVICE_BADGES
                                  ];
                                return (
                                  <Badge
                                    key={service}
                                    variant="outline"
                                    className={cn(
                                      "text-[10px] font-semibold",
                                      config?.className ??
                                        "border-border bg-muted text-foreground"
                                    )}
                                  >
                                    {config?.shortLabel ?? service}
                                  </Badge>
                                );
                              })}
                            </div>
                          )}

                          <div className="space-y-0.5 border-t border-border/80 pt-2 text-[11px] text-muted-foreground">
                            <p className="truncate">{venue.address}</p>
                            {venue.opening_hours && (
                              <p className="truncate text-foreground/80">
                                Horário: {venue.opening_hours}
                              </p>
                            )}
                          </div>
                        </CardContent>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>
            ) : (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                  <Store className="mb-2 size-7 text-muted-foreground/60" />
                  <p className="text-sm font-semibold text-foreground">
                    Guia de Lugares e Luderias em Manaus
                  </p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    Conhece loja, luderia ou espaço de RPG em Manaus? Sugira
                    para a comunidade.
                  </p>
                  <Link
                    href="/lugares"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "mt-3 gap-1.5"
                    )}
                  >
                    <Store className="size-3.5" />
                    Explorar & Sugerir Lugares
                  </Link>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Coluna Lateral (Direita ~1/3) */}
        <aside className="space-y-6 lg:col-span-4">
          <HomeRankingCard
            monthlyTop5={monthlyTop5}
            annualTop5={annualTop5}
            currentMonthLabel={currentMonthLabel}
            currentYear={currentYear}
          />

          {/* Atalhos da Comunidade */}
          <Card>
            <CardContent className="space-y-3 pt-5 pb-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Atalhos da Comunidade
                </h3>
                <p className="text-xs text-muted-foreground">
                  Board Games & RPG presencial em Manaus.
                </p>
              </div>

              <div className="grid gap-2">
                <Link
                  href="/mesas/nova"
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="size-4 text-primary" />
                    Criar Mesa Presencial
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Link>

                <Link
                  href="/bazar"
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-amber-500/40 hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2.5">
                    <ShoppingBag className="size-4 text-amber-400" />
                    Anunciar no Bazar
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Link>

                <Link
                  href="/eventos"
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-amber-500/40 hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2.5">
                    <CalendarDays className="size-4 text-amber-700 dark:text-amber-300" />
                    Ver Eventos & Encontrões
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Link>

                <Link
                  href="/lugares"
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-sky-500/40 hover:bg-muted/60"
                >
                  <span className="flex items-center gap-2.5">
                    <Store className="size-4 text-sky-400" />
                    Sugerir Lugar em Manaus
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </aside>
      </section>
    </div>
  );
}
