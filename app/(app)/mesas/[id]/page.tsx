import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  Dice5,
  Lock,
  LockOpen,
  MapPin,
  MessageSquareLock,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  DIFFICULTY_LABELS,
  GAME_TABLE_SAFE_COLUMNS,
  TABLE_STATUS_LABELS,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import type {
  Game,
  GameTableSafe,
  Message,
  Profile,
  TableDifficulty,
  TableStatus,
} from "@/types/database";
import {
  TableChat,
  type ChatSenderProfile,
} from "@/components/mesas/table-chat";
import {
  TableDetailActions,
  type ParticipantWithProfile,
} from "@/components/mesas/table-detail-actions";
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

interface MesaDetailPageProps {
  params: Promise<{ id: string }>;
}

type PublicProfile = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url" | "neighborhood"
>;

function formatFullDateTime(isoDate: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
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

  const { data: tableData, error: tableError } = await supabase
    .from("game_tables")
    .select(GAME_TABLE_SAFE_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (tableError || !tableData) {
    notFound();
  }

  const table = tableData as GameTableSafe;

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
  const occupiedSeats = approvedParticipants.length + 1;

  const isHost = Boolean(user && user.id === table.host_id);
  const myParticipationRow = user
    ? rawParticipants.find((p) => p.user_id === user.id) ?? null
    : null;
  const isApproved = myParticipationRow?.status === "approved";
  const canAccessChat = isHost || isApproved;

  let fullAddress: string | null = null;
  if (user) {
    const { data: rpcAddress } = await supabase.rpc("get_table_address", {
      p_table_id: table.id,
    });
    fullAddress = rpcAddress ?? null;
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

  const hostDisplayName =
    hostProfile?.full_name || hostProfile?.username || "Anfitrião";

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
          Voltar para Mesas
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
                className={getDifficultyBadgeClass(table.difficulty)}
              >
                Dificuldade: {DIFFICULTY_LABELS[table.difficulty]}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <MapPin className="size-3" />
                {table.neighborhood}
              </Badge>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {table.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CalendarClock className="size-4 text-primary" />
                <span className="capitalize">
                  {formatFullDateTime(table.scheduled_at)}
                </span>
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
                {getInitials(hostProfile?.full_name, hostProfile?.username)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Anfitrião da mesa
              </p>
              <p className="truncate text-sm font-semibold text-foreground">
                {hostDisplayName}
              </p>
              {hostProfile?.username && (
                <Link
                  href={`/perfil/${hostProfile.username}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  @{hostProfile.username}
                </Link>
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
        {/* Coluna Esquerda (2/3): Jogos, Localização, Jogadores e Chat */}
        <div className="space-y-6 lg:col-span-2">
          {/* Jogos da Mesa */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Dice5 className="size-5 text-primary" />
                Jogos Previstos ({games.length})
              </CardTitle>
              <CardDescription>
                Títulos selecionados pelo anfitrião para esta sessão.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {games.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhum jogo vinculado a esta mesa.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {games.map((game) => (
                    <div
                      key={game.id}
                      className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3"
                    >
                      <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card">
                        {game.cover_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={game.cover_url}
                            alt={game.title}
                            className="size-full object-cover"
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
                Localização e Privacidade
              </CardTitle>
              <CardDescription>
                Bairro público em Manaus e proteção automática do endereço exato.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
                <span className="text-sm text-muted-foreground">
                  Bairro em Manaus
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {table.neighborhood}
                </span>
              </div>

              {fullAddress ? (
                <div className="space-y-1.5 rounded-xl border border-emerald-600/35 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
                    <LockOpen className="size-4" />
                    Endereço completo liberado
                  </div>
                  <p className="text-sm font-medium text-emerald-950 dark:text-emerald-100">
                    {fullAddress}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-emerald-800/80 dark:text-emerald-300/80">
                    <ShieldCheck className="size-3.5 shrink-0" />
                    Visível apenas para o anfitrião e jogadores aprovados.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-50/60 p-4 dark:bg-amber-950/30">
                  <Lock className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" />
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                      Endereço exato protegido
                    </p>
                    <p className="leading-relaxed text-amber-900/90 dark:text-amber-200/85">
                      Por segurança e privacidade do anfitrião, o endereço
                      completo só é exibido após você entrar na sua conta e ter
                      sua solicitação de vaga aprovada.
                    </p>
                  </div>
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
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar size="sm">
                    <AvatarImage
                      src={hostProfile?.avatar_url ?? undefined}
                      alt={hostDisplayName}
                    />
                    <AvatarFallback className="bg-primary/15 text-primary">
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
                        className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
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
                          className="border-emerald-600/30 bg-emerald-50 text-[10px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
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
