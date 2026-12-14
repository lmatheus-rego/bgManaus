import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Dice5,
  EyeOff,
  Globe,
  Lock,
  LockOpen,
  MapPin,
  MessageSquareLock,
  Scale,
  ShieldCheck,
  Sparkles,
  Swords,
  Timer,
  Users,
} from "lucide-react";
import {
  ADDRESS_VISIBILITY_LABELS,
  DIFFICULTY_LABELS,
  GAME_TABLE_BASE_COLUMNS,
  GAME_TABLE_SAFE_COLUMNS,
  isTableDateTbd,
  isTableLocationTbd,
  TABLE_STATUS_LABELS,
} from "@/lib/constants/manaus";
import { getMyPrivateAddress } from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type {
  AddressVisibility,
  Game,
  GameTableSafe,
  Message,
  Profile,
  TableCategory,
  TableDifficulty,
  TableStatus,
} from "@/types/database";
import { EditTableDialog } from "@/components/mesas/edit-table-dialog";
import {
  TableChat,
  type ChatSenderProfile,
} from "@/components/mesas/table-chat";
import {
  TableDetailActions,
  type ParticipantWithProfile,
} from "@/components/mesas/table-detail-actions";
import {
  TableSeatingDiagram,
  type SeatingPlayer,
} from "@/components/mesas/table-seating-diagram";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detalhes da Mesa — Mesa Aberta Manaus",
  description:
    "Confira os detalhes, assentos e local da mesa no Mesa Aberta Manaus.",
};

const GAME_TABLE_WITH_TBD_COLUMNS =
  "id, host_id, title, description, scheduled_at, date_tbd, estimated_duration_minutes, max_players, difficulty, neighborhood, status, address_visibility, public_address, latitude, longitude, created_at, category, decide_on_spot" as const;

const GAME_TABLE_EXTENDED_COLUMNS =
  "id, host_id, title, description, scheduled_at, estimated_duration_minutes, max_players, difficulty, neighborhood, status, address_visibility, public_address, latitude, longitude, created_at, category, decide_on_spot" as const;

const CATEGORY_SHORT_LABELS: Record<TableCategory, string> = {
  boardgame: "Board Game",
  rpg: "RPG de Mesa",
  both: "BG & RPG",
};

function getCategoryBadgeClass(category: TableCategory): string {
  switch (category) {
    case "rpg":
      return "border-purple-500/40 bg-purple-500/15 text-purple-700 dark:text-purple-300";
    case "both":
      return "border-primary/40 bg-primary/10 text-primary";
    case "boardgame":
    default:
      return "border-blue-600/35 bg-blue-600/10 text-blue-800 dark:text-blue-200";
  }
}

interface MesaDetailPageProps {
  params: Promise<{ id: string }>;
}

type PublicProfile = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url" | "neighborhood"
>;

function formatFullDateTime(table: {
  scheduled_at: string | null;
  date_tbd?: boolean;
}): string {
  if (isTableDateTbd(table)) {
    return "Data a definir (a combinar no chat)";
  }
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Manaus",
  }).format(new Date(table.scheduled_at as string));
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

export default async function MesaDetailPage({ params }: MesaDetailPageProps) {
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    notFound();
  }

  const supabase = await createClient();

  let table: GameTableSafe | null = null;
  const resWithTbd = await supabase
    .from("game_tables")
    .select(GAME_TABLE_WITH_TBD_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (!resWithTbd.error && resWithTbd.data) {
    table = resWithTbd.data as GameTableSafe;
  } else {
    const resExtended = await supabase
      .from("game_tables")
      .select(GAME_TABLE_EXTENDED_COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (!resExtended.error && resExtended.data) {
      table = resExtended.data as GameTableSafe;
    } else if (resExtended.error) {
      const resSafe = await supabase
        .from("game_tables")
        .select(GAME_TABLE_SAFE_COLUMNS)
        .eq("id", id)
        .maybeSingle();

      if (!resSafe.error && resSafe.data) {
        table = resSafe.data as GameTableSafe;
      } else if (resSafe.error) {
        const resBase = await supabase
          .from("game_tables")
          .select(GAME_TABLE_BASE_COLUMNS)
          .eq("id", id)
          .maybeSingle();

        if (resBase.data) {
          table = {
            ...resBase.data,
            address_visibility: "approved",
            public_address: null,
            latitude: null,
            longitude: null,
          };
        }
      }
    }
  }

  if (!table) {
    notFound();
  }

  const category: TableCategory = table.category ?? "boardgame";

  const [
    {
      data: { user },
    },
    hostRes,
    tableGamesRes,
    participantsRes,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url, neighborhood")
      .eq("id", table.host_id)
      .maybeSingle(),
    supabase.from("table_games").select("game_id").eq("table_id", table.id),
    supabase
      .from("table_participants")
      .select("id, user_id, status, message, created_at")
      .eq("table_id", table.id)
      .order("created_at", { ascending: true }),
  ]);

  const hostProfile: PublicProfile | null = hostRes.data ?? null;

  const gameIds = Array.from(
    new Set((tableGamesRes.data ?? []).map((item) => item.game_id))
  );
  let games: Game[] = [];
  if (gameIds.length > 0) {
    const { data: gamesData } = await supabase
      .from("games")
      .select("*")
      .in("id", gameIds);
    games = gamesData ?? [];
  }

  const rawParticipants = participantsRes.data ?? [];
  const participantUserIds = Array.from(
    new Set(rawParticipants.map((p) => p.user_id))
  );

  const profileMap = new Map<string, PublicProfile>();
  if (hostProfile) {
    profileMap.set(hostProfile.id, hostProfile);
  }

  if (participantUserIds.length > 0) {
    const { data: participantProfiles } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url, neighborhood")
      .in("id", participantUserIds);

    for (const p of participantProfiles ?? []) {
      profileMap.set(p.id, p);
    }
  }

  const participants: ParticipantWithProfile[] = rawParticipants.map((p) => ({
    ...p,
    profile: profileMap.get(p.user_id) ?? null,
  }));

  const approvedParticipants = participants.filter(
    (p) => p.status === "approved"
  );
  const pendingCount = participants.filter(
    (p) => p.status === "pending"
  ).length;
  const occupiedSeats = approvedParticipants.length + 1;
  const freeSeats = Math.max(0, table.max_players - occupiedSeats);

  const isHost = Boolean(user && user.id === table.host_id);
  const myParticipationRow = user
    ? rawParticipants.find((p) => p.user_id === user.id) ?? null
    : null;
  const isApproved = myParticipationRow?.status === "approved";
  const canAccessChat = isHost || isApproved;

  const isLocationTbd = isTableLocationTbd(table.neighborhood);
  const addressVisibility: AddressVisibility = isLocationTbd
    ? "neighborhood_only"
    : (table.address_visibility ?? "approved");
  let resolvedAddress: string | null = null;
  let hostOwnAddress: string | null = null;
  let defaultProfileAddress: string | null = null;

  if (isHost && user) {
    const [{ data: hostRpcAddr }, savedAddr] = await Promise.all([
      supabase.rpc("get_table_address", { p_table_id: table.id }),
      getMyPrivateAddress(user.id),
    ]);
    hostOwnAddress = hostRpcAddr?.trim() || null;
    defaultProfileAddress = savedAddr;
  }

  if (addressVisibility === "public") {
    resolvedAddress = table.public_address?.trim() || null;
    if (!resolvedAddress) {
      if (isHost && hostOwnAddress) {
        resolvedAddress = hostOwnAddress;
      } else {
        const { data: rpcAddress } = await supabase.rpc("get_table_address", {
          p_table_id: table.id,
        });
        resolvedAddress = rpcAddress?.trim() || null;
      }
    }
  } else if (addressVisibility === "approved" && user) {
    if (isHost && hostOwnAddress) {
      resolvedAddress = hostOwnAddress;
    } else {
      const { data: rpcAddress } = await supabase.rpc("get_table_address", {
        p_table_id: table.id,
      });
      resolvedAddress = rpcAddress?.trim() || null;
    }
  }

  let initialMessages: Message[] = [];
  let chatProfiles: ChatSenderProfile[] = [];

  if (canAccessChat && user) {
    const { data: messagesData } = await supabase
      .from("messages")
      .select("*")
      .eq("table_id", table.id)
      .order("created_at", { ascending: true })
      .limit(200);

    initialMessages = messagesData ?? [];

    const missingSenderIds = Array.from(
      new Set(
        initialMessages
          .map((m) => m.sender_id)
          .filter((senderId) => !profileMap.has(senderId))
      )
    );

    if (missingSenderIds.length > 0) {
      const { data: extraProfiles } = await supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url, neighborhood")
        .in("id", missingSenderIds);

      for (const p of extraProfiles ?? []) {
        profileMap.set(p.id, p);
      }
    }

    chatProfiles = Array.from(profileMap.values()).map((p) => ({
      id: p.id,
      username: p.username,
      full_name: p.full_name,
      avatar_url: p.avatar_url,
    }));
  }

  const hostDisplayName = hostProfile?.username
    ? `@${hostProfile.username}`
    : "Anfitrião";

  const approvedSeatingPlayers: SeatingPlayer[] = approvedParticipants.map(
    (p) => ({
      name: p.profile?.username ? `@${p.profile.username}` : "Jogador",
      username: p.profile?.username,
    })
  );

  const primaryGame = games[0];

  return (
    <div className="space-y-6">
      {/* Voltar */}
      <div>
        <Link
          href="/mesas"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-ml-2 gap-1.5 text-muted-foreground",
          })}
        >
          <ArrowLeft className="size-4" />
          Mesas
        </Link>
      </div>

      {/* Cabeçalho da Mesa */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className={getStatusBadgeClass(table.status)}
              >
                {TABLE_STATUS_LABELS[table.status]}
              </Badge>
              <Badge
                variant="outline"
                className={`gap-1 ${getCategoryBadgeClass(category)}`}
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
              {isLocationTbd ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                >
                  <MapPin className="size-3" />
                  Endereço a definir
                </Badge>
              ) : (
                <>
                  <Badge variant="secondary" className="gap-1">
                    <MapPin className="size-3 text-primary" />
                    {table.neighborhood}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="gap-1 border-border bg-muted/40 text-muted-foreground"
                  >
                    {addressVisibility === "public" ? (
                      <Globe className="size-3 text-emerald-400" />
                    ) : addressVisibility === "neighborhood_only" ? (
                      <EyeOff className="size-3 text-amber-400" />
                    ) : (
                      <Lock className="size-3 text-amber-400" />
                    )}
                    {ADDRESS_VISIBILITY_LABELS[addressVisibility]}
                  </Badge>
                </>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {table.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CalendarClock className="size-4 text-primary" />
                <span className="capitalize">{formatFullDateTime(table)}</span>
              </span>

              {table.estimated_duration_minutes && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4 text-muted-foreground" />
                  {table.estimated_duration_minutes} min estimados
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Users className="size-4 text-primary" />
                {occupiedSeats}/{table.max_players} jogadores
              </span>

              {isHost && (
                <EditTableDialog
                  table={table}
                  initialGames={games}
                  initialFullAddress={hostOwnAddress}
                  defaultProfileAddress={defaultProfileAddress}
                  minPlayersAllowed={occupiedSeats}
                />
              )}

              {user && (
                <Link
                  href={`/partidas?mesa=${table.id}`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "xs" }),
                    "gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                  )}
                >
                  <Timer className="size-3.5" />
                  Cronometrar / Registrar Partida
                </Link>
              )}
            </div>
          </div>

          {/* Card do Anfitrião */}
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3 md:min-w-60">
            <Avatar size="lg">
              <AvatarImage
                src={hostProfile?.avatar_url ?? undefined}
                alt={hostDisplayName}
              />
              <AvatarFallback className="bg-primary/15 font-semibold text-primary">
                {getInitials(null, hostProfile?.username)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Anfitrião da mesa
              </p>
              {hostProfile?.username ? (
                <Link
                  href={`/perfil/${hostProfile.username}`}
                  className="truncate text-sm font-semibold text-primary hover:underline"
                >
                  @{hostProfile.username}
                </Link>
              ) : (
                <p className="truncate text-sm font-semibold text-foreground">
                  {hostDisplayName}
                </p>
              )}
            </div>
          </div>
        </div>

        {table.description && (
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
              {table.description}
            </p>
          </div>
        )}
      </div>

      {/* Grade Principal */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Coluna Esquerda (2/3): Desenho da Mesa, Jogos, Localização e Chat */}
        <div className="space-y-6 lg:col-span-2">
          {/* Desenho da Mesa e Assentos (modo completo) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Users className="size-5 text-primary" />
                  Assentos da Mesa
                </span>
                <Badge variant="secondary">
                  {occupiedSeats}/{table.max_players} ocupados
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid items-center gap-5 md:grid-cols-[minmax(300px,1.25fr)_1fr]">
                <TableSeatingDiagram
                  maxPlayers={table.max_players}
                  status={table.status}
                  hostName={hostDisplayName}
                  approvedPlayers={approvedSeatingPlayers}
                  approvedCount={approvedParticipants.length}
                  pendingCount={pendingCount}
                  category={table.category ?? "boardgame"}
                  isDecideOnSpot={games.length === 0}
                  extraGamesCount={Math.max(0, games.length - 1)}
                  gameCoverUrl={primaryGame?.cover_url ?? null}
                  gameTitle={primaryGame?.title ?? null}
                />

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-border bg-muted/25 p-3">
                      <p className="text-[11px] font-medium text-muted-foreground uppercase">
                        Confirmados
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-blue-800 dark:text-blue-300">
                        {occupiedSeats}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/25 p-3">
                      <p className="text-[11px] font-medium text-muted-foreground uppercase">
                        Vagas livres
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-emerald-700 dark:text-emerald-300">
                        {table.status === "open" ? freeSeats : 0}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-border/80 bg-muted/20 p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      Lugares ocupados na mesa:
                    </p>
                    <ul className="space-y-1 text-muted-foreground">
                      <li className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-primary">
                          • {hostDisplayName} (Anfitrião)
                        </span>
                        {hostProfile?.username && (
                          <Link
                            href={`/perfil/${hostProfile.username}`}
                            className="shrink-0 text-primary hover:underline"
                          >
                            @{hostProfile.username}
                          </Link>
                        )}
                      </li>
                      {approvedParticipants.map((participant) => {
                        const pName = participant.profile?.username
                          ? `@${participant.profile.username}`
                          : "Jogador";
                        return (
                          <li
                            key={participant.id}
                            className="flex items-center justify-between gap-2"
                          >
                            {participant.profile?.username ? (
                              <Link
                                href={`/perfil/${participant.profile.username}`}
                                className="truncate font-medium text-blue-800 hover:underline dark:text-blue-300"
                              >
                                • @{participant.profile.username}
                              </Link>
                            ) : (
                              <span className="truncate text-blue-800 dark:text-blue-300">
                                • {pName}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {pendingCount > 0 && table.status === "open" && (
                      <p className="pt-1 text-[11px] text-amber-700/90 dark:text-amber-300/90">
                        + {pendingCount}{" "}
                        {pendingCount === 1
                          ? "solicitação aguardando aprovação"
                          : "solicitações aguardando aprovação"}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Jogos da Mesa */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Dice5 className="size-5 text-primary" />
                {games.length === 0 ? "Jogo" : `Jogos (${games.length})`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {games.length === 0 ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge
                    variant="outline"
                    className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  >
                    <Sparkles className="size-3 text-amber-400" />
                    Jogo a decidir na hora
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    O grupo decide na hora da sessão.
                  </span>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {games.map((game) => (
                    <div
                      key={game.id}
                      className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3"
                    >
                      <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                        {game.cover_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={game.cover_url}
                            alt={game.title}
                            className="size-full object-contain"
                          />
                        ) : (
                          <Dice5 className="size-6 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {game.title}
                        </p>
                        {game.original_title &&
                          game.original_title !== game.title && (
                            <p className="truncate text-xs text-muted-foreground">
                              {game.original_title}
                            </p>
                          )}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          {(game.min_players || game.max_players) && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="size-3" />
                              {game.min_players ?? "?"}–
                              {game.max_players ?? "?"} jog.
                            </span>
                          )}
                          {game.playtime_minutes && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3" />
                              {game.playtime_minutes} min
                            </span>
                          )}
                          {game.weight && (
                            <span className="inline-flex items-center gap-1">
                              <Scale className="size-3" />
                              Peso {Number(game.weight).toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Localização e Privacidade */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="size-5 text-primary" />
                Localização
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
                <span className="text-sm text-muted-foreground">
                  Bairro
                </span>
                <span
                  className={cn(
                    "text-sm font-semibold text-foreground",
                    isLocationTbd && "text-amber-700 dark:text-amber-300"
                  )}
                >
                  {isLocationTbd ? "Endereço a definir" : table.neighborhood}
                </span>
              </div>

              {isLocationTbd ? (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-amber-500" />
                  <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    O bairro e o endereço exato ficaram em aberto para o grupo combinar no chat da mesa.
                  </p>
                </div>
              ) : addressVisibility === "public" ? (
                <div className="space-y-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-300 uppercase">
                    <Globe className="size-4" />
                    Endereço público
                  </div>
                  <p className="text-sm font-medium text-emerald-950 dark:text-emerald-100">
                    {resolvedAddress || table.neighborhood}
                  </p>
                </div>
              ) : addressVisibility === "neighborhood_only" ? (
                <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
                  <EyeOff className="mt-0.5 size-4 shrink-0 text-amber-400" />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Apenas o bairro{" "}
                    <strong className="text-foreground">
                      {table.neighborhood}
                    </strong>{" "}
                    é exibido. O ponto de encontro é combinado no chat.
                  </p>
                </div>
              ) : resolvedAddress ? (
                <div className="space-y-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-300 uppercase">
                    <LockOpen className="size-4" />
                    Endereço liberado
                  </div>
                  <p className="text-sm font-medium text-emerald-950 dark:text-emerald-100">
                    {resolvedAddress}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-emerald-700/85 dark:text-emerald-300/85">
                    <ShieldCheck className="size-3.5 shrink-0" />
                    Visível apenas para anfitrião e confirmados.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5">
                  <Lock className="mt-0.5 size-4 shrink-0 text-amber-400" />
                  <p className="text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/90">
                    Endereço protegido. Liberado após sua vaga ser aprovada.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Chat Realtime da Mesa */}
          {canAccessChat && user ? (
            <TableChat
              tableId={table.id}
              currentUserId={user.id}
              hostId={table.host_id}
              initialMessages={initialMessages}
              initialProfiles={chatProfiles}
            />
          ) : (
            <Card className="border-dashed">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquareLock className="size-5 text-muted-foreground" />
                  Chat da Mesa
                </CardTitle>
                <CardDescription>
                  O chat em tempo real fica disponível apenas para o anfitrião e
                  jogadores com vaga confirmada nesta mesa.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>

        {/* Coluna Direita (1/3): Ações, Painel do Anfitrião e Jogadores Confirmados */}
        <div className="space-y-6">
          <TableDetailActions
            tableId={table.id}
            tableStatus={table.status}
            maxPlayers={table.max_players}
            occupiedSeats={occupiedSeats}
            isAuthenticated={Boolean(user)}
            isHost={isHost}
            myParticipation={myParticipationRow}
            participants={participants}
          />

          {/* Lista de Jogadores Confirmados */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Users className="size-4 text-primary" />
                  Jogadores Confirmados
                </span>
                <Badge variant="secondary">
                  {occupiedSeats}/{table.max_players}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {/* Anfitrião */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar size="sm">
                    <AvatarImage
                      src={hostProfile?.avatar_url ?? undefined}
                      alt={hostDisplayName}
                    />
                    <AvatarFallback className="bg-primary/20 text-primary">
                      {getInitials(
                        hostProfile?.full_name,
                        hostProfile?.username
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {hostDisplayName}
                    </p>
                    {hostProfile?.username && (
                      <Link
                        href={`/perfil/${hostProfile.username}`}
                        className="text-xs text-primary hover:underline"
                      >
                        @{hostProfile.username}
                      </Link>
                    )}
                  </div>
                </div>
                <Badge variant="default" className="text-[10px]">
                  Anfitrião
                </Badge>
              </div>

              {/* Aprovados */}
              {approvedParticipants.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted-foreground">
                  Ainda não há outros jogadores confirmados.
                </p>
              ) : (
                <ul className="space-y-2">
                  {approvedParticipants.map((participant) => {
                    const pProfile = participant.profile;
                    const pName =
                      pProfile?.full_name || pProfile?.username || "Jogador";
                    return (
                      <li
                        key={participant.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar size="sm">
                            <AvatarImage
                              src={pProfile?.avatar_url ?? undefined}
                              alt={pName}
                            />
                            <AvatarFallback>
                              {getInitials(
                                pProfile?.full_name,
                                pProfile?.username
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {pName}
                            </p>
                            {pProfile?.username && (
                              <Link
                                href={`/perfil/${pProfile.username}`}
                                className="text-xs text-primary hover:underline"
                              >
                                @{pProfile.username}
                              </Link>
                            )}
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-emerald-500/35 bg-emerald-500/15 text-[10px] text-emerald-700 dark:text-emerald-300"
                        >
                          Confirmado
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
