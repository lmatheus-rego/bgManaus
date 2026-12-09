"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Dice5,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Star,
  Timer,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deletePlaySessionAction,
  recordPlaySessionAction,
} from "@/actions/partidas";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MANAUS_ZONES_AND_NEIGHBORHOODS } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import {
  clearActiveTimer,
  computeElapsedSeconds,
  formatDurationHMS,
  formatDurationHuman,
  readActiveTimer,
  saveActiveTimer,
  type ActivePlayTimerState,
  type ActiveTimerPlayer,
} from "@/lib/utils/play-timer-storage";
import type { Game, PlaySession, PlaySessionPlayer } from "@/types/database";

export interface PartidaCommunityProfile {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  neighborhood: string;
}

export interface EnrichedPlaySession extends PlaySession {
  game: Game | null;
  recorder: PartidaCommunityProfile | null;
  players: PlaySessionPlayer[];
}

export interface PrefillMesaContext {
  tableId: string;
  tableTitle: string;
  neighborhood: string;
  game: Game | null;
  players: ActiveTimerPlayer[];
}

interface PartidasHubProps {
  currentUser: PartidaCommunityProfile | null;
  ludotecaGames: Game[];
  communityProfiles: PartidaCommunityProfile[];
  mySessions: EnrichedPlaySession[];
  communitySessions: EnrichedPlaySession[];
  prefillMesa?: PrefillMesaContext | null;
}

function getLocalDateTimeInputValue(date = new Date()): string {
  const tzOffsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function formatPlayedAtManaus(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Manaus",
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

function makeDefaultPlayers(
  currentUser: PartidaCommunityProfile | null,
  prefillMesa?: PrefillMesaContext | null
): ActiveTimerPlayer[] {
  if (prefillMesa && prefillMesa.players.length > 0) {
    return prefillMesa.players;
  }
  if (currentUser) {
    return [
      {
        id: "self",
        userId: currentUser.id,
        name: currentUser.full_name || currentUser.username,
        score: "",
        isWinner: false,
        isNewPlayer: false,
      },
    ];
  }
  return [
    {
      id: "guest-1",
      userId: null,
      name: "Jogador 1",
      score: "",
      isWinner: false,
      isNewPlayer: false,
    },
  ];
}

export function PartidasHub({
  currentUser,
  ludotecaGames,
  communityProfiles,
  mySessions,
  communitySessions,
  prefillMesa = null,
}: PartidasHubProps) {
  const router = useRouter();
  const [entryMode, setEntryMode] = useState<"timer" | "manual">("timer");
  const [selectedGame, setSelectedGame] = useState<Game | null>(
    prefillMesa?.game ?? null
  );
  const [tableId, setTableId] = useState<string | null>(
    prefillMesa?.tableId ?? null
  );
  const [neighborhood, setNeighborhood] = useState<string>(
    prefillMesa?.neighborhood || currentUser?.neighborhood || "Centro"
  );
  const [locationName, setLocationName] = useState<string>("");
  const [playedAtInput, setPlayedAtInput] = useState<string>(() =>
    getLocalDateTimeInputValue()
  );
  const [durationHours, setDurationHours] = useState<string>("1");
  const [durationMinutes, setDurationMinutes] = useState<string>("0");
  const [isCooperative, setIsCooperative] = useState<boolean>(false);
  const [coopWon, setCoopWon] = useState<boolean>(true);
  const [rating, setRating] = useState<number | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [players, setPlayers] = useState<ActiveTimerPlayer[]>(() =>
    makeDefaultPlayers(currentUser, prefillMesa)
  );
  const [newGuestName, setNewGuestName] = useState<string>("");
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>("");

  // Estado do Cronômetro ao Vivo
  const [activeTimer, setActiveTimer] = useState<ActivePlayTimerState | null>(
    null
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [showTimerDetails, setShowTimerDetails] = useState<boolean>(
    Boolean(prefillMesa)
  );

  // Histórico & filtros
  const [feedTab, setFeedTab] = useState<"mine" | "community">(
    currentUser ? "mine" : "community"
  );
  const [historyQuery, setHistoryQuery] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  // Hidrata timer salvo no localStorage
  useEffect(() => {
    const saved = readActiveTimer();
    if (!saved) return;

    setActiveTimer(saved);
    setElapsedSeconds(computeElapsedSeconds(saved));
    setSelectedGame({
      id: saved.gameId,
      external_id: null,
      source: "manual",
      title: saved.gameTitle,
      original_title: null,
      cover_url: saved.gameCoverUrl,
      weight: null,
      playtime_minutes: null,
      min_players: null,
      max_players: null,
      mechanics: [],
      created_at: new Date().toISOString(),
    });
    setTableId(saved.tableId);
    if (saved.neighborhood) setNeighborhood(saved.neighborhood);
    if (saved.locationName) setLocationName(saved.locationName);
    setIsCooperative(saved.isCooperative);
    setCoopWon(saved.coopWon);
    if (saved.players.length > 0) setPlayers(saved.players);
    setShowTimerDetails(true);
  }, []);

  // Tick a cada segundo enquanto o cronômetro estiver rodando
  useEffect(() => {
    if (!activeTimer || !activeTimer.isRunning) return;
    const interval = setInterval(() => {
      setElapsedSeconds(computeElapsedSeconds(activeTimer));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTimer]);

  // Estatísticas pessoais do jogador
  const personalStats = useMemo(() => {
    const totalPlays = mySessions.length;
    const totalSeconds = mySessions.reduce(
      (sum, s) => sum + Math.max(0, s.duration_seconds),
      0
    );
    const distinctGames = new Set(mySessions.map((s) => s.game_id)).size;
    const wins = mySessions.filter((s) => {
      if (s.is_cooperative) return Boolean(s.coop_won);
      if (!currentUser) return false;
      return s.players.some((p) => p.user_id === currentUser.id && p.is_winner);
    }).length;

    return { totalPlays, totalSeconds, distinctGames, wins };
  }, [mySessions, currentUser]);

  function persistTimerUpdate(next: ActivePlayTimerState | null) {
    setActiveTimer(next);
    if (next) {
      saveActiveTimer(next);
      setElapsedSeconds(computeElapsedSeconds(next));
    } else {
      clearActiveTimer();
      setElapsedSeconds(0);
    }
  }

  function handleSelectGame(game: Game) {
    setSelectedGame(game);
    if (activeTimer) {
      persistTimerUpdate({
        ...activeTimer,
        gameId: game.id,
        gameTitle: game.title,
        gameCoverUrl: game.cover_url,
      });
    }
  }

  function handleStartOrResumeTimer() {
    if (!currentUser) {
      toast.error("Faça login para cronometrar e salvar suas partidas.");
      router.push("/login?redirect=/partidas");
      return;
    }

    if (!selectedGame) {
      toast.error("Selecione um jogo antes de dar o Play.");
      return;
    }

    const now = Date.now();
    const baseState: ActivePlayTimerState = activeTimer
      ? {
          ...activeTimer,
          gameId: selectedGame.id,
          gameTitle: selectedGame.title,
          gameCoverUrl: selectedGame.cover_url,
          tableId,
          neighborhood,
          locationName,
          isRunning: true,
          startedAtMs: now,
          firstStartedAtIso:
            activeTimer.firstStartedAtIso ?? new Date(now).toISOString(),
          isCooperative,
          coopWon,
          players,
        }
      : {
          gameId: selectedGame.id,
          gameTitle: selectedGame.title,
          gameCoverUrl: selectedGame.cover_url,
          tableId,
          neighborhood,
          locationName,
          isRunning: true,
          startedAtMs: now,
          firstStartedAtIso: new Date(now).toISOString(),
          accumulatedSeconds: 0,
          isCooperative,
          coopWon,
          players,
        };

    persistTimerUpdate(baseState);
    toast.success(`Cronômetro iniciado para "${selectedGame.title}"!`);
  }

  function handlePauseTimer() {
    if (!activeTimer || !activeTimer.isRunning) return;
    const now = Date.now();
    const total = computeElapsedSeconds(activeTimer, now);
    persistTimerUpdate({
      ...activeTimer,
      isRunning: false,
      startedAtMs: null,
      accumulatedSeconds: total,
      neighborhood,
      locationName,
      isCooperative,
      coopWon,
      players,
    });
  }

  function handleResetTimer() {
    persistTimerUpdate(null);
    toast.info("Cronômetro zerado.");
  }

  function handlePrepareFinishFromTimer() {
    const now = Date.now();
    const total = activeTimer ? computeElapsedSeconds(activeTimer, now) : 0;

    if (activeTimer && activeTimer.isRunning) {
      persistTimerUpdate({
        ...activeTimer,
        isRunning: false,
        startedAtMs: null,
        accumulatedSeconds: total,
      });
    }

    const totalMinutes = Math.max(1, Math.round(total / 60));
    setDurationHours(String(Math.floor(totalMinutes / 60)));
    setDurationMinutes(String(totalMinutes % 60));
    setShowTimerDetails(true);
  }

  function syncPlayersToTimer(nextPlayers: ActiveTimerPlayer[]) {
    setPlayers(nextPlayers);
    if (activeTimer) {
      persistTimerUpdate({ ...activeTimer, players: nextPlayers });
    }
  }

  function handleAddGuestPlayer() {
    const name = newGuestName.trim();
    if (!name) return;
    const next: ActiveTimerPlayer[] = [
      ...players,
      {
        id: `guest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: null,
        name,
        score: "",
        isWinner: false,
        isNewPlayer: false,
      },
    ];
    syncPlayersToTimer(next);
    setNewGuestName("");
  }

  function handleAddCommunityPlayer(profileId: string | null) {
    if (!profileId) return;
    const target = communityProfiles.find((p) => p.id === profileId);
    if (!target) return;
    if (players.some((p) => p.userId === target.id)) {
      toast.info("Esse jogador já está na lista da partida.");
      setSelectedCommunityId("");
      return;
    }

    const next: ActiveTimerPlayer[] = [
      ...players,
      {
        id: `user-${target.id}`,
        userId: target.id,
        name: target.full_name || target.username,
        score: "",
        isWinner: false,
        isNewPlayer: false,
      },
    ];
    syncPlayersToTimer(next);
    setSelectedCommunityId("");
  }

  function updatePlayerField(
    id: string,
    patch: Partial<ActiveTimerPlayer>
  ) {
    syncPlayersToTimer(
      players.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  }

  function removePlayerRow(id: string) {
    if (players.length <= 1) {
      toast.error("A partida precisa ter pelo menos 1 jogador.");
      return;
    }
    syncPlayersToTimer(players.filter((p) => p.id !== id));
  }

  function handleSaveSession(e: React.FormEvent) {
    e.preventDefault();

    if (!currentUser) {
      toast.error("Faça login para salvar partidas no seu diário.");
      router.push("/login?redirect=/partidas");
      return;
    }

    if (!selectedGame) {
      toast.error("Selecione o jogo da partida.");
      return;
    }

    const cleanedPlayers = players
      .map((p) => ({
        userId: p.userId,
        playerName: p.name.trim(),
        score:
          p.score.trim() !== "" && !Number.isNaN(Number(p.score.replace(",", ".")))
            ? Number(p.score.replace(",", "."))
            : null,
        isWinner: p.isWinner,
        isNewPlayer: p.isNewPlayer,
      }))
      .filter((p) => p.playerName.length > 0);

    if (cleanedPlayers.length === 0) {
      toast.error("Adicione pelo menos 1 jogador com nome válido.");
      return;
    }

    const finalDurationSeconds =
      entryMode === "timer" && activeTimer && !showTimerDetails
        ? computeElapsedSeconds(activeTimer)
        : entryMode === "timer" && activeTimer && elapsedSeconds > 0
          ? elapsedSeconds
          : Math.max(
              0,
              (Number(durationHours || "0") * 60 +
                Number(durationMinutes || "0")) *
                60
            );

    const startedAtIso =
      entryMode === "timer" && activeTimer?.firstStartedAtIso
        ? activeTimer.firstStartedAtIso
        : null;
    const endedAtIso =
      entryMode === "timer" && activeTimer ? new Date().toISOString() : null;

    startSaving(async () => {
      const result = await recordPlaySessionAction({
        gameId: selectedGame.id,
        tableId,
        playedAt: new Date(playedAtInput || Date.now()).toISOString(),
        startedAt: startedAtIso,
        endedAt: endedAtIso,
        durationSeconds: Math.round(finalDurationSeconds),
        neighborhood: neighborhood || null,
        locationName: locationName.trim() || null,
        isCooperative,
        coopWon: isCooperative ? coopWon : null,
        rating,
        notes: notes.trim() || null,
        isPublic,
        players: cleanedPlayers,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        `Partida de "${selectedGame.title}" registrada (${formatDurationHuman(
          finalDurationSeconds
        )})!`
      );

      clearActiveTimer();
      setActiveTimer(null);
      setElapsedSeconds(0);
      setNotes("");
      setRating(null);
      setPlayedAtInput(getLocalDateTimeInputValue());
      setShowTimerDetails(false);
      setFeedTab("mine");
      router.refresh();
    });
  }

  function handleDeleteSession(sessionId: string) {
    setDeletingId(sessionId);
    startSaving(async () => {
      try {
        const result = await deletePlaySessionAction(sessionId);
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success("Partida removida do diário.");
        router.refresh();
      } finally {
        setDeletingId(null);
      }
    });
  }

  function filterSessions(list: EnrichedPlaySession[]): EnrichedPlaySession[] {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => {
      const haystack = [
        s.game?.title ?? "",
        s.neighborhood ?? "",
        s.location_name ?? "",
        s.notes ?? "",
        ...s.players.map((p) => p.player_name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  const filteredMySessions = filterSessions(mySessions);
  const filteredCommunitySessions = filterSessions(communitySessions);

  function renderSessionCard(session: EnrichedPlaySession, allowDelete: boolean) {
    const game = session.game;
    const isDeleting = deletingId === session.id;

    return (
      <Card
        key={session.id}
        className="overflow-hidden border-border transition-shadow hover:shadow-sm"
      >
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {/* Capa do jogo sem cortes */}
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/60 p-1">
              {game?.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={game.cover_url}
                  alt={game.title}
                  className="size-full object-contain"
                />
              ) : (
                <Dice5 className="size-8 text-muted-foreground" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-base font-bold text-foreground">
                      {game?.title ?? "Jogo de Tabuleiro"}
                    </h3>
                    <Badge
                      variant="secondary"
                      className="gap-1 bg-primary/15 text-primary"
                    >
                      <Clock className="size-3" />
                      {formatDurationHuman(session.duration_seconds)}
                    </Badge>
                    {session.is_cooperative && (
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[11px]",
                          session.coop_won
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                        )}
                      >
                        {session.coop_won
                          ? "Coop • Vitória"
                          : "Coop • Derrota"}
                      </Badge>
                    )}
                    {!session.is_public && (
                      <Badge variant="outline" className="gap-1 text-[10px]">
                        <EyeOff className="size-3" />
                        Privada
                      </Badge>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 capitalize">
                      <CalendarDays className="size-3.5 text-amber-500" />
                      {formatPlayedAtManaus(session.played_at)}
                    </span>
                    {(session.neighborhood || session.location_name) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5 text-primary" />
                        {[session.location_name, session.neighborhood]
                          .filter(Boolean)
                          .join(" • ")}
                      </span>
                    )}
                    {session.rating && (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-amber-500">
                        {Array.from({ length: session.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="size-3 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </span>
                    )}
                  </div>
                </div>

                {allowDelete && (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    disabled={isDeleting}
                    onClick={() => handleDeleteSession(session.id)}
                    aria-label="Excluir partida"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    {isDeleting ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </Button>
                )}
              </div>

              {/* Placar dos jogadores */}
              {session.players.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {session.players.map((player) => (
                    <div
                      key={player.id}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs",
                        player.is_winner
                          ? "border-amber-500/45 bg-amber-500/15 font-semibold text-amber-900 dark:text-amber-200"
                          : "border-border bg-muted/40 text-foreground"
                      )}
                    >
                      {player.is_winner && (
                        <Trophy className="size-3.5 text-amber-500" />
                      )}
                      <span>{player.player_name}</span>
                      {player.score !== null && (
                        <span className="rounded bg-background/70 px-1.5 py-0.5 font-mono text-[11px] font-bold">
                          {player.score} pts
                        </span>
                      )}
                      {player.is_new_player && (
                        <Badge
                          variant="outline"
                          className="h-4 border-sky-500/40 bg-sky-500/10 px-1 text-[9px] text-sky-700 dark:text-sky-300"
                        >
                          1ª vez
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {session.notes && (
                <p className="rounded-lg border border-border/70 bg-muted/25 px-3 py-2 text-xs text-muted-foreground">
                  {session.notes}
                </p>
              )}

              {session.recorder && (
                <div className="flex items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
                  <Avatar className="size-5">
                    <AvatarImage
                      src={session.recorder.avatar_url ?? undefined}
                      alt={session.recorder.username}
                    />
                    <AvatarFallback className="text-[9px]">
                      {(
                        session.recorder.full_name ||
                        session.recorder.username ||
                        "JG"
                      )
                        .slice(0, 2)
                        .toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span>
                    Registrada por{" "}
                    <Link
                      href={`/perfil/${session.recorder.username}`}
                      className="font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      @{session.recorder.username}
                    </Link>
                  </span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/35 bg-primary/15 text-primary">
            <Timer className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Diário de Partidas &amp; Cronômetro
            </h1>
            <p className="text-sm text-muted-foreground">
              Dê o play durante o jogo, pause se precisar e registre placares,
              vencedores e tempo jogado em Manaus.
            </p>
          </div>
        </div>

        {prefillMesa && (
          <Badge
            variant="outline"
            className="gap-1.5 border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
          >
            <Users className="size-3.5" />
            Vinculado à mesa: {prefillMesa.tableTitle}
          </Badge>
        )}
      </div>

      {/* Estatísticas Pessoais (quando logado) */}
      {currentUser && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Partidas Registradas
              </p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">
                {personalStats.totalPlays}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Tempo Total na Mesa
              </p>
              <p className="mt-1 text-2xl font-extrabold text-primary">
                {personalStats.totalSeconds > 0
                  ? formatDurationHuman(personalStats.totalSeconds)
                  : "0 min"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Jogos Diferentes
              </p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">
                {personalStats.distinctGames}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Vitórias
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                <Trophy className="size-5" />
                {personalStats.wins}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Card Principal — Cronômetro & Formulário de Partida */}
      <Card className="overflow-visible border-primary/25 shadow-sm">
        <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="size-5 text-primary" />
            Nova Partida
          </CardTitle>

          <div className="inline-flex rounded-xl border border-border bg-muted/50 p-1">
            <button
              type="button"
              onClick={() => setEntryMode("timer")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                entryMode === "timer"
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Timer className="size-3.5" />
              Cronômetro (Dar o Play)
            </button>
            <button
              type="button"
              onClick={() => setEntryMode("manual")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                entryMode === "manual"
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Clock className="size-3.5" />
              Registro Manual
            </button>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          <form onSubmit={handleSaveSession} className="space-y-5">
            {/* 1. Escolha do Jogo */}
            <div className="space-y-2.5">
              <Label>Qual jogo está na mesa? *</Label>

              {selectedGame ? (
                <div className="flex items-center gap-3 rounded-xl border border-primary/35 bg-primary/5 p-3">
                  <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                    {selectedGame.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedGame.cover_url}
                        alt={selectedGame.title}
                        className="size-full object-contain"
                      />
                    ) : (
                      <Dice5 className="size-6 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-foreground">
                      {selectedGame.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedGame.playtime_minutes
                        ? `Tempo médio estimado: ${selectedGame.playtime_minutes} min`
                        : "Pronto para contar o tempo da mesa"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedGame(null)}
                  >
                    Trocar jogo
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <GameSearchCombobox
                    onSelect={handleSelectGame}
                    placeholder="Buscar jogo ou sistema de RPG para a partida..."
                  />

                  {ludotecaGames.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Escolha rápida da sua Ludoteca:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ludotecaGames.slice(0, 10).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => handleSelectGame(g)}
                            className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-primary/10 hover:text-primary"
                          >
                            {g.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. Painel do Cronômetro ao Vivo */}
            {entryMode === "timer" && (
              <div className="bg-encontro-aguas relative overflow-hidden rounded-2xl border border-primary/35 p-5 text-white shadow-md">
                <div
                  aria-hidden="true"
                  className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-80"
                />
                <div className="relative z-10 flex flex-col items-center justify-between gap-4 sm:flex-row">
                  <div className="space-y-1 text-center sm:text-left">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          activeTimer?.isRunning
                            ? "animate-pulse bg-emerald-400"
                            : activeTimer
                              ? "bg-amber-400"
                              : "bg-white/50"
                        )}
                      />
                      {activeTimer?.isRunning
                        ? "Partida em andamento"
                        : activeTimer
                          ? "Cronômetro pausado"
                          : "Pronto para dar o play"}
                    </span>
                    <p className="font-mono text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
                      {formatDurationHMS(elapsedSeconds)}
                    </p>
                    <p className="text-xs text-emerald-100/85">
                      O contador continua rodando mesmo se você navegar pelo
                      site.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {!activeTimer?.isRunning ? (
                      <Button
                        type="button"
                        onClick={handleStartOrResumeTimer}
                        className="gap-1.5 bg-amber-500 font-bold text-stone-950 hover:bg-amber-400"
                      >
                        <Play className="size-4 fill-current" />
                        {activeTimer ? "Retomar" : "Dar o Play!"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        onClick={handlePauseTimer}
                        variant="outline"
                        className="gap-1.5 border-white/30 bg-white/15 font-semibold text-white hover:bg-white/25 hover:text-white"
                      >
                        <Pause className="size-4" />
                        Pausar
                      </Button>
                    )}

                    {activeTimer && (
                      <>
                        <Button
                          type="button"
                          onClick={handlePrepareFinishFromTimer}
                          className="gap-1.5 bg-emerald-500 font-bold text-stone-950 hover:bg-emerald-400"
                        >
                          <Square className="size-4 fill-current" />
                          Encerrar e Registrar
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={handleResetTimer}
                          title="Zerar cronômetro"
                          className="border border-white/20 text-white hover:bg-white/15 hover:text-white"
                        >
                          <RotateCcw className="size-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Toggle para preencher jogadores enquanto cronometra */}
            {entryMode === "timer" && !showTimerDetails && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowTimerDetails(true)}
                  className="text-xs text-primary"
                >
                  Configurar jogadores, placar e local agora →
                </Button>
              </div>
            )}

            {/* 3. Detalhes da Partida, Jogadores e Placar */}
            {(entryMode === "manual" || showTimerDetails) && (
              <div className="space-y-5 border-t border-border pt-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Duração em Horas/Minutos */}
                  <div className="space-y-1.5">
                    <Label>Duração da Partida</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <Input
                          type="number"
                          min={0}
                          max={72}
                          value={durationHours}
                          onChange={(e) => setDurationHours(e.target.value)}
                        />
                        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                          h
                        </span>
                      </div>
                      <div className="relative">
                        <Input
                          type="number"
                          min={0}
                          max={59}
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(e.target.value)}
                        />
                        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                          min
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Data e Hora */}
                  <div className="space-y-1.5">
                    <Label htmlFor="played-at">Data e Hora</Label>
                    <Input
                      id="played-at"
                      type="datetime-local"
                      value={playedAtInput}
                      onChange={(e) => setPlayedAtInput(e.target.value)}
                    />
                  </div>

                  {/* Bairro de Manaus */}
                  <div className="space-y-1.5">
                    <Label>Bairro (Manaus)</Label>
                    <Select
                      value={neighborhood}
                      onValueChange={(val) => {
                        if (val) setNeighborhood(val);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Selecione o bairro">
                          {neighborhood || "Selecione o bairro"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {MANAUS_ZONES_AND_NEIGHBORHOODS.map((group) => (
                          <SelectGroup key={group.zone}>
                            <SelectLabel>{group.zone}</SelectLabel>
                            {group.neighborhoods.map((bairro) => (
                              <SelectItem key={bairro} value={bairro}>
                                {bairro}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        ))}
                        <SelectGroup>
                          <SelectLabel>Outros</SelectLabel>
                          <SelectItem value="Outros">Outros</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Local */}
                  <div className="space-y-1.5">
                    <Label htmlFor="location-name">Local / Espaço</Label>
                    <Input
                      id="location-name"
                      type="text"
                      maxLength={120}
                      placeholder="Ex: Casa, Luderia, Sesc..."
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                    />
                  </div>
                </div>

                {/* Modo Competitivo vs Cooperativo + Visibilidade */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCooperative(false)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                        !isCooperative
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground"
                      )}
                    >
                      Modo Competitivo
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCooperative(true)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                        isCooperative
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground"
                      )}
                    >
                      Modo Cooperativo
                    </button>

                    {isCooperative && (
                      <div className="ml-2 inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCoopWon(true)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-xs font-semibold",
                            coopWon
                              ? "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                              : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          Grupo Venceu
                        </button>
                        <button
                          type="button"
                          onClick={() => setCoopWon(false)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-xs font-semibold",
                            !coopWon
                              ? "border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : "border-border bg-card text-muted-foreground"
                          )}
                        >
                          Grupo Perdeu
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsPublic((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    {isPublic ? (
                      <>
                        <Eye className="size-3.5 text-primary" />
                        Pública na comunidade
                      </>
                    ) : (
                      <>
                        <EyeOff className="size-3.5 text-muted-foreground" />
                        Somente no meu diário
                      </>
                    )}
                  </button>
                </div>

                {/* Jogadores & Placar */}
                <div className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Label>Jogadores &amp; Pontuação *</Label>

                    <div className="flex flex-wrap items-center gap-2">
                      {communityProfiles.length > 0 && (
                        <Select
                          value={selectedCommunityId}
                          onValueChange={handleAddCommunityPlayer}
                        >
                          <SelectTrigger className="h-8 w-52 text-xs">
                            <SelectValue placeholder="Adicionar jogador cadastrado">
                              Adicionar do portal...
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {communityProfiles.map((member) => (
                              <SelectItem key={member.id} value={member.id}>
                                {member.full_name || member.username} (@
                                {member.username})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}

                      <div className="flex items-center gap-1.5">
                        <Input
                          type="text"
                          value={newGuestName}
                          onChange={(e) => setNewGuestName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddGuestPlayer();
                            }
                          }}
                          placeholder="Nome do convidado..."
                          className="h-8 w-44 text-xs"
                        />
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={handleAddGuestPlayer}
                          className="h-8 gap-1"
                        >
                          <UserPlus className="size-3.5" />
                          Adicionar
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {players.map((player, idx) => (
                      <div
                        key={player.id}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/25 p-2.5 sm:flex-nowrap"
                      >
                        <span className="w-6 text-center text-xs font-bold text-muted-foreground">
                          #{idx + 1}
                        </span>
                        <Input
                          type="text"
                          value={player.name}
                          onChange={(e) =>
                            updatePlayerField(player.id, {
                              name: e.target.value,
                            })
                          }
                          placeholder="Nome do jogador"
                          className="h-8 min-w-36 flex-1 text-xs sm:text-sm"
                        />
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={player.score}
                          onChange={(e) =>
                            updatePlayerField(player.id, {
                              score: e.target.value,
                            })
                          }
                          placeholder="Pontos"
                          className="h-8 w-24 text-xs"
                        />
                        {!isCooperative && (
                          <Button
                            type="button"
                            size="xs"
                            variant={player.isWinner ? "default" : "outline"}
                            onClick={() =>
                              updatePlayerField(player.id, {
                                isWinner: !player.isWinner,
                              })
                            }
                            className={cn(
                              "h-8 gap-1",
                              player.isWinner &&
                                "bg-amber-500 text-stone-950 hover:bg-amber-400"
                            )}
                          >
                            <Trophy className="size-3.5" />
                            Venceu
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant={player.isNewPlayer ? "secondary" : "ghost"}
                          onClick={() =>
                            updatePlayerField(player.id, {
                              isNewPlayer: !player.isNewPlayer,
                            })
                          }
                          title="Marcar primeira vez jogando este título"
                          className="h-8 text-[11px]"
                        >
                          1ª vez
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          onClick={() => removePlayerRow(player.id)}
                          aria-label="Remover jogador"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Avaliação + Anotações */}
                <div className="grid gap-4 md:grid-cols-[220px_1fr]">
                  <div className="space-y-1.5">
                    <Label>Sua nota para a partida</Label>
                    <div className="flex items-center gap-1 pt-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            setRating((prev) => (prev === star ? null : star))
                          }
                          aria-label={`${star} estrela(s)`}
                          className="rounded p-1 transition-transform hover:scale-110"
                        >
                          <Star
                            className={cn(
                              "size-5",
                              rating !== null && star <= rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-muted-foreground/40"
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="session-notes">
                      Anotações da mesa (opcional)
                    </Label>
                    <Textarea
                      id="session-notes"
                      rows={2}
                      maxLength={1500}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ex: Jogamos com a expansão, virada épica no último turno..."
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  {!currentUser && (
                    <Link
                      href="/login?redirect=/partidas"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      Entrar para salvar partida
                    </Link>
                  )}
                  <Button
                    type="submit"
                    disabled={isSaving || !selectedGame}
                    className="gap-1.5"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="size-4" />
                        Salvar Partida
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Histórico de Partidas */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Histórico de Partidas
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Acompanhe o tempo jogado e os placares recentes da comunidade.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Filtrar por jogo, jogador ou bairro..."
              className="pl-9"
            />
          </div>
        </div>

        <Tabs
          value={feedTab}
          onValueChange={(val) => {
            if (val === "mine" || val === "community") setFeedTab(val);
          }}
        >
          <TabsList>
            {currentUser && (
              <TabsTrigger value="mine" className="gap-1.5">
                Minhas Partidas
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                  {mySessions.length}
                </Badge>
              </TabsTrigger>
            )}
            <TabsTrigger value="community" className="gap-1.5">
              Comunidade Manaus
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {communitySessions.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          {currentUser && (
            <TabsContent value="mine" className="mt-4 space-y-3">
              {filteredMySessions.length > 0 ? (
                filteredMySessions.map((session) =>
                  renderSessionCard(session, true)
                )
              ) : (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                    <Timer className="mb-2 size-8 text-muted-foreground/60" />
                    <p className="text-sm font-semibold text-foreground">
                      Nenhuma partida registrada no seu diário ainda
                    </p>
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">
                      Escolha um jogo acima e clique em &ldquo;Dar o Play!&rdquo;
                      para começar a contar seu tempo na mesa.
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          )}

          <TabsContent value="community" className="mt-4 space-y-3">
            {filteredCommunitySessions.length > 0 ? (
              filteredCommunitySessions.map((session) =>
                renderSessionCard(
                  session,
                  Boolean(currentUser && session.recorded_by === currentUser.id)
                )
              )
            ) : (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                  <Plus className="mb-2 size-8 text-muted-foreground/60" />
                  <p className="text-sm font-semibold text-foreground">
                    Nenhuma partida pública encontrada
                  </p>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    Seja o primeiro a registrar uma jogatina pública da
                    comunidade em Manaus!
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
