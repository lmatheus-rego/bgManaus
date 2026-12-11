"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Dice5,
  HeartHandshake,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  Sparkles,
  Swords,
  User,
  Users,
  X,
} from "lucide-react";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { EditProfileDialog } from "@/components/perfil/edit-profile-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DAY_PERIODS_PT,
  DIFFICULTY_LABELS,
  isTableDateTbd,
  isTableLocationTbd,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  MECHANICS_OPTIONS,
  normalizeNeighborhood,
  STYLES_OPTIONS,
  TABLE_CATEGORY_LABELS,
  VERSATILE_PREFERENCE,
  WEEKDAYS_PT,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type {
  MatchPlayerInput,
  PlayerMatchResult,
  SharedGameReason,
  TableMatchResult,
} from "@/lib/utils/player-match";

interface PlayerMatchHubProps {
  currentUser: MatchPlayerInput;
  defaultAddress: string | null;
  matches: PlayerMatchResult[];
  tableMatches?: TableMatchResult[];
}

type EntityView = "tables" | "players";
type MatchTab = "all" | "schedule" | "taste" | "games";

const GAME_REASON_META: Record<
  SharedGameReason,
  { label: string; className: string }
> = {
  they_own_you_want: {
    label: "Tem o que você quer jogar",
    className:
      "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
  },
  you_own_they_want: {
    label: "Quer jogar o seu",
    className:
      "border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-200",
  },
  both_want: {
    label: "Ambos querem jogar",
    className:
      "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200",
  },
  both_owned: {
    label: "Ambos possuem",
    className: "border-border bg-muted text-muted-foreground",
  },
};

function getScoreBadgeClasses(score: number): string {
  if (score >= 70) {
    return "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (score >= 40) {
    return "border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-200";
  }
  return "border-border bg-muted text-muted-foreground";
}

function formatMatchTableDate(table: TableMatchResult["item"]["table"]): string {
  if (isTableDateTbd(table) || !table.scheduled_at) {
    return "Data a definir";
  }
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Manaus",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(table.scheduled_at));
}

export function PlayerMatchHub({
  currentUser,
  defaultAddress,
  matches,
  tableMatches = [],
}: PlayerMatchHubProps) {
  const [entityView, setEntityView] = useState<EntityView>(
    tableMatches.length > 0 ? "tables" : "players"
  );
  const [activeTab, setActiveTab] = useState<MatchTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dayFilter, setDayFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [preferenceFilter, setPreferenceFilter] = useState<string>("all");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<string>("all");

  const myProfile = currentUser.profile;
  const myDays = myProfile.availability_days ?? [];
  const myPeriods = myProfile.availability_periods ?? [];
  const myStyles = myProfile.favorite_styles ?? [];
  const myMechanics = myProfile.favorite_mechanics ?? [];

  const isMissingSchedule = myDays.length === 0 && myPeriods.length === 0;
  const isMissingTastes = myStyles.length === 0 && myMechanics.length === 0;
  const isMeVersatile =
    myStyles.some((s) => s === VERSATILE_PREFERENCE) ||
    myMechanics.some((m) => m === VERSATILE_PREFERENCE);

  const preferenceOptions = useMemo(() => {
    const combined = Array.from(
      new Set([...STYLES_OPTIONS, ...MECHANICS_OPTIONS])
    );
    return combined;
  }, []);

  const counts = useMemo(
    () => ({
      all: matches.length,
      schedule: matches.filter((m) => m.hasScheduleMatch).length,
      taste: matches.filter((m) => m.hasTasteMatch).length,
      games: matches.filter((m) => m.hasGamesMatch).length,
    }),
    [matches]
  );

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = matches.filter((m) => {
      if (activeTab === "schedule" && !m.hasScheduleMatch) return false;
      if (activeTab === "taste" && !m.hasTasteMatch) return false;
      if (activeTab === "games" && !m.hasGamesMatch) return false;

      if (dayFilter !== "all") {
        const candDays = m.candidate.profile.availability_days ?? [];
        if (!candDays.includes(dayFilter)) return false;
      }

      if (periodFilter !== "all") {
        const candPeriods = m.candidate.profile.availability_periods ?? [];
        if (!candPeriods.includes(periodFilter)) return false;
      }

      if (preferenceFilter !== "all") {
        if (preferenceFilter === VERSATILE_PREFERENCE) {
          if (!m.isCandidateVersatile) return false;
        } else {
          const hasPref =
            m.candidateStylesNormalized.includes(preferenceFilter) ||
            m.candidateMechanicsNormalized.includes(preferenceFilter) ||
            m.isCandidateVersatile;
          if (!hasPref) return false;
        }
      }

      if (neighborhoodFilter !== "all") {
        const candBairro = normalizeNeighborhood(
          m.candidate.profile.neighborhood
        );
        if (candBairro !== neighborhoodFilter) return false;
      }

      if (q) {
        const haystack = [
          m.candidate.profile.full_name ?? "",
          m.candidate.profile.username,
          m.candidate.profile.neighborhood,
          ...m.candidate.games.map((g) => g.title),
          ...m.candidateStylesNormalized,
          ...m.candidateMechanicsNormalized,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (activeTab === "schedule") {
      return [...list].sort(
        (a, b) => b.scheduleScore - a.scheduleScore || b.score - a.score
      );
    }
    if (activeTab === "taste") {
      return [...list].sort(
        (a, b) => b.tasteScore - a.tasteScore || b.score - a.score
      );
    }
    if (activeTab === "games") {
      return [...list].sort(
        (a, b) => b.gamesScore - a.gamesScore || b.score - a.score
      );
    }
    return list;
  }, [
    matches,
    activeTab,
    dayFilter,
    periodFilter,
    preferenceFilter,
    neighborhoodFilter,
    searchQuery,
  ]);

  const filteredTableMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return tableMatches.filter((tm) => {
      if (neighborhoodFilter !== "all") {
        const tableBairro = normalizeNeighborhood(tm.item.table.neighborhood);
        if (tableBairro !== neighborhoodFilter) return false;
      }

      if (q) {
        const haystack = [
          tm.item.table.title,
          tm.item.table.description ?? "",
          tm.item.table.neighborhood,
          tm.item.hostName,
          ...tm.item.games.map((g) => g.title),
          ...tm.matchedCharacteristics,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [tableMatches, neighborhoodFilter, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    dayFilter !== "all" ||
    periodFilter !== "all" ||
    preferenceFilter !== "all" ||
    neighborhoodFilter !== "all";

  function clearFilters() {
    setSearchQuery("");
    setDayFilter("all");
    setPeriodFilter("all");
    setPreferenceFilter("all");
    setNeighborhoodFilter("all");
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="bg-encontro-aguas relative overflow-hidden rounded-2xl border border-primary/30 p-4 text-white shadow-md sm:p-5">
        <div
          aria-hidden="true"
          className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-90"
        />
        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
              <HeartHandshake className="size-3.5" />
              Match de Jogadores &amp; Mesas
            </span>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Mesas abertas e jogadores compatíveis em Manaus
            </h1>
            <p className="max-w-xl text-xs text-emerald-100/90 sm:text-sm">
              Cruzamos seus horários, temáticas/mecânicas (ou{" "}
              <strong>Versátil</strong>) e os jogos que você{" "}
              <strong>quer jogar</strong> com mesas abertas e outros jogadores.
            </p>
          </div>

          <div className="shrink-0">
            <EditProfileDialog
              profile={myProfile}
              defaultAddress={defaultAddress}
              triggerLabel="Ajustar Horários & Gostos"
              triggerVariant="default"
            />
          </div>
        </div>
      </div>

      {/* Resumo das preferências atuais do jogador + alerta se faltar preencher */}
      <Card
        className={cn(
          "border-border",
          (isMissingSchedule || isMissingTastes) &&
            "border-amber-500/40 bg-amber-500/5"
        )}
      >
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">
                Seu Perfil para Match ({normalizeNeighborhood(myProfile.neighborhood)})
              </h2>
              {isMeVersatile && (
                <Badge className="gap-1 bg-emerald-600 text-[11px] text-white">
                  <Sparkles className="size-3" />
                  Versátil • Joga de tudo
                </Badge>
              )}
            </div>
            <Link
              href="/meu-perfil"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Gerenciar jogos na Ludoteca →
            </Link>
          </div>

          {isMissingSchedule || isMissingTastes ? (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 sm:flex-row sm:items-center">
              <p>
                {isMissingSchedule && isMissingTastes
                  ? "Você ainda não marcou seus dias disponíveis nem suas temáticas/mecânicas favoritas."
                  : isMissingSchedule
                    ? "Marque os dias da semana e turnos em que você costuma jogar para encontrar horários coincidentes."
                    : "Escolha suas temáticas/mecânicas favoritas (ou marque Versátil) para melhorar seu Match."}
              </p>
              <EditProfileDialog
                profile={myProfile}
                defaultAddress={defaultAddress}
                triggerLabel="Preencher Agora"
                triggerVariant="default"
              />
            </div>
          ) : (
            <div className="grid gap-3 text-xs md:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                <p className="mb-1.5 font-semibold text-muted-foreground">
                  Dias &amp; Turnos
                </p>
                <div className="flex flex-wrap gap-1">
                  {myDays.map((d) => (
                    <Badge key={d} variant="secondary" className="text-[10px]">
                      {d}
                    </Badge>
                  ))}
                  {myPeriods.map((p) => (
                    <Badge
                      key={p}
                      variant="outline"
                      className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-800 dark:text-amber-200"
                    >
                      {p}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                <p className="mb-1.5 font-semibold text-muted-foreground">
                  Temáticas &amp; Mecânicas
                </p>
                <div className="flex flex-wrap gap-1">
                  {[...myStyles, ...myMechanics].slice(0, 6).map((pref) => (
                    <Badge
                      key={pref}
                      variant="outline"
                      className={cn(
                        "text-[10px]",
                        pref === VERSATILE_PREFERENCE &&
                          "border-emerald-500/50 bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      {pref}
                    </Badge>
                  ))}
                  {myStyles.length + myMechanics.length > 6 && (
                    <Badge variant="secondary" className="text-[10px]">
                      +{myStyles.length + myMechanics.length - 6}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                <p className="mb-1.5 font-semibold text-muted-foreground">
                  Sua Ludoteca
                </p>
                <p className="text-foreground">
                  <strong>
                    {currentUser.games.filter((g) => g.isOwned).length}
                  </strong>{" "}
                  jogos na coleção •{" "}
                  <strong>
                    {currentUser.games.filter((g) => g.wantToPlay).length}
                  </strong>{" "}
                  em Quero Jogar
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Seletor segregado: Mesas Abertas vs Jogadores */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Tipo de Match
          </p>
          <p className="text-xs text-muted-foreground">
            {entityView === "tables"
              ? "Mesas com vagas abertas compatíveis com os jogos que você quer jogar, mecânicas e horários."
              : "Jogadores em Manaus com horários, gostos e lista de jogos parecidos com os seus."}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Alternar entre matches de mesas abertas e jogadores"
          className="inline-flex shrink-0 rounded-xl border border-border bg-muted/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={entityView === "tables"}
            onClick={() => setEntityView("tables")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all",
              entityView === "tables"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Dice5 className="size-3.5" />
            Mesas Abertas
            <Badge
              variant="secondary"
              className={cn(
                "h-4 px-1.5 text-[10px]",
                entityView === "tables" && "bg-white/20 text-white"
              )}
            >
              {tableMatches.length}
            </Badge>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={entityView === "players"}
            onClick={() => setEntityView("players")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all",
              entityView === "players"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="size-3.5" />
            Jogadores
            <Badge
              variant="secondary"
              className={cn(
                "h-4 px-1.5 text-[10px]",
                entityView === "players" && "bg-white/20 text-white"
              )}
            >
              {matches.length}
            </Badge>
          </button>
        </div>
      </div>

      {entityView === "tables" ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Título da mesa, jogo, mecânica ou anfitrião..."
                  className="pl-9 text-xs"
                />
              </div>

              <Select
                value={neighborhoodFilter}
                onValueChange={(val) => {
                  if (val) setNeighborhoodFilter(val);
                }}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue>
                    {neighborhoodFilter === "all"
                      ? "Todos os bairros"
                      : neighborhoodFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os bairros</SelectItem>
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

              {(searchQuery.trim().length > 0 || neighborhoodFilter !== "all") && (
                <div className="flex items-center justify-end sm:col-span-2 lg:col-span-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={clearFilters}
                    className="gap-1 text-muted-foreground"
                  >
                    <X className="size-3.5" />
                    Limpar filtros
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {filteredTableMatches.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Dice5 className="mb-2 size-9 text-muted-foreground/60" />
                <p className="text-sm font-semibold text-foreground">
                  Nenhuma mesa aberta encontrada com esses filtros
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  Adicione jogos em &ldquo;Quero Jogar&rdquo; no seu perfil ou
                  abra uma nova mesa para a galera de Manaus!
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {(searchQuery.trim().length > 0 ||
                    neighborhoodFilter !== "all") && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={clearFilters}
                    >
                      Limpar filtros
                    </Button>
                  )}
                  <Link
                    href="/mesas/nova"
                    className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}
                  >
                    <PlusCircle className="size-3.5" />
                    Abrir Mesa Agora
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredTableMatches.map((tm) => {
                const table = tm.item.table;
                const category = table.category ?? "boardgame";
                const diffInfo = DIFFICULTY_LABELS[table.difficulty];
                const isTbd = isTableDateTbd(table);
                const freeSeats = Math.max(
                  0,
                  table.max_players - tm.item.occupiedSeats
                );

                return (
                  <Card
                    key={table.id}
                    className="flex flex-col justify-between overflow-hidden border-border transition-shadow hover:border-primary/40 hover:shadow-md"
                  >
                    <div>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge className="gap-1 bg-amber-600 px-1.5 py-0 text-[10px] text-white">
                                <Dice5 className="size-2.5" />
                                Mesa Aberta
                              </Badge>
                              <Badge
                                variant="outline"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {category === "rpg" ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Swords className="size-2.5 text-purple-500" />
                                    {TABLE_CATEGORY_LABELS.rpg}
                                  </span>
                                ) : (
                                  TABLE_CATEGORY_LABELS.boardgame
                                )}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="px-1.5 py-0 text-[10px]"
                              >
                                {diffInfo}
                              </Badge>
                            </div>

                            <Link
                              href={`/mesas/${table.id}`}
                              className="line-clamp-2 block text-base font-bold text-foreground hover:text-primary hover:underline"
                            >
                              {table.title}
                            </Link>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 text-foreground/85",
                                  isTableLocationTbd(table.neighborhood) &&
                                    "font-medium text-amber-700 dark:text-amber-300"
                                )}
                              >
                                <MapPin className="size-3 text-primary" />
                                {isTableLocationTbd(table.neighborhood)
                                  ? "Endereço a definir"
                                  : normalizeNeighborhood(table.neighborhood)}
                              </span>
                              {tm.sameNeighborhood ? (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0 text-[10px] text-emerald-700 dark:text-emerald-300"
                                >
                                  Mesmo bairro
                                </Badge>
                              ) : tm.sameZone && tm.tableZone ? (
                                <Badge
                                  variant="outline"
                                  className="border-sky-500/40 bg-sky-500/10 px-1.5 py-0 text-[10px] text-sky-700 dark:text-sky-300"
                                >
                                  {tm.tableZone}
                                </Badge>
                              ) : null}
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-2.5 py-1 text-xs font-extrabold",
                                getScoreBadgeClasses(tm.score)
                              )}
                            >
                              {tm.score}% Match
                            </Badge>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-3 pt-0 text-xs">
                        {/* Jogos / Decidir na hora */}
                        <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/25 p-2.5">
                          <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                            <Dice5 className="size-3.5 text-primary" />
                            {tm.item.games.length > 0
                              ? `Jogos da mesa (${tm.item.games.length})`
                              : "Jogo em aberto (decidido na hora)"}
                          </p>

                          {tm.item.games.length > 0 ? (
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {tm.item.games.slice(0, 4).map((g) => {
                                const isWant = tm.matchedWantGames.includes(
                                  g.title
                                );
                                const isOwned = tm.matchedOwnedGames.includes(
                                  g.title
                                );
                                return (
                                  <div
                                    key={g.id}
                                    className="flex items-center gap-2 rounded-lg border border-border bg-card p-1.5"
                                  >
                                    <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded bg-muted/60 p-0.5">
                                      {g.coverUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                          src={g.coverUrl}
                                          alt={g.title}
                                          className="size-full object-contain"
                                        />
                                      ) : (
                                        <Dice5 className="size-4 text-muted-foreground" />
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-[11px] font-semibold text-foreground">
                                        {g.title}
                                      </p>
                                      {isWant ? (
                                        <Badge
                                          variant="outline"
                                          className="mt-0.5 border-emerald-500/40 bg-emerald-500/15 px-1 py-0 text-[9px] text-emerald-800 dark:text-emerald-200"
                                        >
                                          Você quer jogar
                                        </Badge>
                                      ) : isOwned ? (
                                        <Badge
                                          variant="outline"
                                          className="mt-0.5 border-sky-500/40 bg-sky-500/15 px-1 py-0 text-[9px] text-sky-800 dark:text-sky-200"
                                        >
                                          Na sua coleção
                                        </Badge>
                                      ) : g.mechanics.length > 0 ? (
                                        <p className="truncate text-[9px] text-muted-foreground">
                                          {g.mechanics.slice(0, 2).join(" • ")}
                                        </p>
                                      ) : null}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">
                              O grupo define o jogo na hora conforme o perfil dos participantes.
                            </p>
                          )}
                        </div>

                        {/* Características, Mecânicas & Horário */}
                        <div className="space-y-2 rounded-xl border border-border/80 bg-muted/25 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                              <Calendar className="size-3.5 text-primary" />
                              <span
                                className={cn(
                                  isTbd &&
                                    "text-amber-700 dark:text-amber-300"
                                )}
                              >
                                {formatMatchTableDate(table)}
                              </span>
                            </span>

                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                              {freeSeats} {freeSeats === 1 ? "vaga" : "vagas"} (
                              {tm.item.occupiedSeats}/{table.max_players})
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {tm.matchedDay && tm.matchedPeriod && (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0 text-[10px] text-emerald-800 dark:text-emerald-200"
                              >
                                Bate com {tm.matchedDay} ({tm.matchedPeriod})
                              </Badge>
                            )}
                            {tm.isDateTbd && (
                              <Badge
                                variant="outline"
                                className="border-amber-500/40 bg-amber-500/15 px-1.5 py-0 text-[10px] text-amber-800 dark:text-amber-200"
                              >
                                Horário flexível a combinar
                              </Badge>
                            )}
                            {tm.matchedCharacteristics.slice(0, 4).map((c) => (
                              <Badge
                                key={c}
                                variant="outline"
                                className="border-amber-500/40 bg-amber-500/10 px-1.5 py-0 text-[10px] text-amber-800 dark:text-amber-200"
                              >
                                {c}
                              </Badge>
                            ))}
                            {tm.isMeVersatile && (
                              <Badge className="bg-emerald-600 px-1.5 py-0 text-[10px] text-white">
                                Versátil
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <PlayerAvatar
                          name={tm.item.hostName}
                          avatarUrl={tm.item.hostAvatarUrl}
                          avatarPreset={tm.item.hostAvatarPreset}
                          size="sm"
                        />
                        <span className="truncate text-xs text-muted-foreground">
                          Anfitrião:{" "}
                          <strong className="text-foreground">
                            {tm.item.hostName}
                          </strong>
                        </span>
                      </div>

                      <Link
                        href={`/mesas/${table.id}`}
                        className={cn(
                          buttonVariants({ size: "xs" }),
                          "gap-1 font-semibold"
                        )}
                      >
                        Ver Mesa &amp; Pedir Vaga
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Abas de critério de Match + Filtros */}
          <div className="space-y-4">
        <Tabs
          value={activeTab}
          onValueChange={(val) => {
            if (
              val === "all" ||
              val === "schedule" ||
              val === "taste" ||
              val === "games"
            ) {
              setActiveTab(val);
            }
          }}
        >
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/70 p-1">
            <TabsTrigger value="all" className="gap-1.5 px-3 py-1.5">
              <HeartHandshake className="size-3.5" />
              <span>Match Geral</span>
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {counts.all}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="schedule" className="gap-1.5 px-3 py-1.5">
              <CalendarClock className="size-3.5" />
              <span>Horários &amp; Dias</span>
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {counts.schedule}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="taste" className="gap-1.5 px-3 py-1.5">
              <Sparkles className="size-3.5" />
              <span>Temática &amp; Mecânica</span>
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {counts.taste}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="games" className="gap-1.5 px-3 py-1.5">
              <Dice5 className="size-3.5" />
              <span>Por Jogo</span>
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {counts.games}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Card>
          <CardContent className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nome, @usuario ou jogo..."
                className="pl-9 text-xs"
              />
            </div>

            <Select
              value={dayFilter}
              onValueChange={(val) => {
                if (val) setDayFilter(val);
              }}
            >
              <SelectTrigger className="w-full text-xs">
                <SelectValue>
                  {dayFilter === "all" ? "Todos os dias" : dayFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os dias</SelectItem>
                {WEEKDAYS_PT.map((day) => (
                  <SelectItem key={day} value={day}>
                    {day}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={periodFilter}
              onValueChange={(val) => {
                if (val) setPeriodFilter(val);
              }}
            >
              <SelectTrigger className="w-full text-xs">
                <SelectValue>
                  {periodFilter === "all" ? "Todos os turnos" : periodFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os turnos</SelectItem>
                {DAY_PERIODS_PT.map((period) => (
                  <SelectItem key={period} value={period}>
                    {period}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={preferenceFilter}
              onValueChange={(val) => {
                if (val) setPreferenceFilter(val);
              }}
            >
              <SelectTrigger className="w-full text-xs">
                <SelectValue>
                  {preferenceFilter === "all"
                    ? "Temática ou mecânica"
                    : preferenceFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Temática ou mecânica</SelectItem>
                {preferenceOptions.map((opt) => (
                  <SelectItem key={opt} value={opt}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={neighborhoodFilter}
              onValueChange={(val) => {
                if (val) setNeighborhoodFilter(val);
              }}
            >
              <SelectTrigger className="w-full text-xs">
                <SelectValue>
                  {neighborhoodFilter === "all"
                    ? "Todos os bairros"
                    : neighborhoodFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os bairros</SelectItem>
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

            {hasActiveFilters && (
              <div className="flex justify-end sm:col-span-2 lg:col-span-5">
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={clearFilters}
                  className="gap-1 text-muted-foreground"
                >
                  <X className="size-3.5" />
                  Limpar filtros
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Resultados de Match */}
      {filteredMatches.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Users className="mb-2 size-9 text-muted-foreground/60" />
            <p className="text-sm font-semibold text-foreground">
              Nenhum jogador encontrado com esses critérios
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Tente limpar os filtros, trocar de aba ou marcar &ldquo;Versátil
              (Joga de tudo)&rdquo; nas suas preferências.
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="mt-4"
              >
                Limpar filtros
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredMatches.map((match) => {
            const p = match.candidate.profile;
            const displayName = p.full_name || p.username;
            const neighborhood = normalizeNeighborhood(p.neighborhood);
            const candDays = p.availability_days ?? [];
            const candPeriods = p.availability_periods ?? [];
            const sharedDaysSet = new Set(match.sharedDays);
            const sharedPeriodsSet = new Set(match.sharedPeriods);

            return (
              <Card
                key={p.id}
                className="flex flex-col justify-between overflow-hidden border-border transition-shadow hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <PlayerAvatar
                          name={displayName}
                          avatarUrl={p.avatar_url}
                          avatarPreset={p.avatar_preset}
                          size="lg"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/perfil/${p.username}`}
                              className="truncate text-base font-bold text-foreground hover:text-primary hover:underline"
                            >
                              {displayName}
                            </Link>
                            {match.isCandidateVersatile && (
                              <Badge className="gap-1 bg-emerald-600 px-1.5 py-0 text-[10px] text-white">
                                <Sparkles className="size-2.5" />
                                Versátil
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            @{p.username}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1 text-foreground/85">
                              <MapPin className="size-3 text-primary" />
                              {neighborhood}
                            </span>
                            {match.sameNeighborhood ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0 text-[10px] text-emerald-700 dark:text-emerald-300"
                              >
                                Mesmo bairro
                              </Badge>
                            ) : match.sameZone ? (
                              <Badge
                                variant="outline"
                                className="border-sky-500/40 bg-sky-500/10 px-1.5 py-0 text-[10px] text-sky-700 dark:text-sky-300"
                              >
                                {match.candidateZone}
                              </Badge>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <Badge
                          variant="outline"
                          className={cn(
                            "px-2.5 py-1 text-xs font-extrabold",
                            getScoreBadgeClasses(match.score)
                          )}
                        >
                          {match.score}% Match
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0 text-xs">
                    {/* Bloco 1: Horários & Dias */}
                    <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/25 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          <CalendarClock className="size-3.5 text-primary" />
                          Horários &amp; Dias
                        </span>
                        {match.hasScheduleMatch ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" />
                            Coincide ({match.sharedDays.length} dia(s),{" "}
                            {match.sharedPeriods.length} turno(s))
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Sem coincidência direta
                          </span>
                        )}
                      </div>

                      {candDays.length > 0 || candPeriods.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {candDays.map((day) => (
                            <Badge
                              key={day}
                              variant={
                                sharedDaysSet.has(day) ? "default" : "secondary"
                              }
                              className={cn(
                                "px-1.5 py-0 text-[10px]",
                                sharedDaysSet.has(day) &&
                                  "bg-primary text-primary-foreground"
                              )}
                            >
                              {day}
                            </Badge>
                          ))}
                          {candPeriods.map((period) => (
                            <Badge
                              key={period}
                              variant="outline"
                              className={cn(
                                "px-1.5 py-0 text-[10px]",
                                sharedPeriodsSet.has(period)
                                  ? "border-amber-500 bg-amber-500/20 font-semibold text-amber-800 dark:text-amber-200"
                                  : "border-border text-muted-foreground"
                              )}
                            >
                              {period}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] italic text-muted-foreground">
                          Jogador ainda não informou os horários.
                        </p>
                      )}

                      {p.availability_notes && (
                        <p className="text-[11px] text-muted-foreground">
                          Obs.: {p.availability_notes}
                        </p>
                      )}
                    </div>

                    {/* Bloco 2: Temáticas & Mecânicas */}
                    <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/25 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          <Sparkles className="size-3.5 text-amber-500" />
                          Temática &amp; Mecânica
                        </span>
                        {match.isCandidateVersatile ? (
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Joga de tudo!
                          </span>
                        ) : match.sharedStyles.length +
                            match.sharedMechanics.length >
                          0 ? (
                          <span className="text-[11px] font-semibold text-primary">
                            {match.sharedStyles.length +
                              match.sharedMechanics.length}{" "}
                            em comum
                          </span>
                        ) : null}
                      </div>

                      {match.candidateStylesNormalized.length > 0 ||
                      match.candidateMechanicsNormalized.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {Array.from(
                            new Set([
                              ...match.candidateStylesNormalized,
                              ...match.candidateMechanicsNormalized,
                            ])
                          )
                            .slice(0, 7)
                            .map((item) => {
                              const isShared =
                                item === VERSATILE_PREFERENCE ||
                                match.sharedStyles.includes(item) ||
                                match.sharedMechanics.includes(item);
                              return (
                                <Badge
                                  key={item}
                                  variant={isShared ? "default" : "outline"}
                                  className={cn(
                                    "px-1.5 py-0 text-[10px]",
                                    item === VERSATILE_PREFERENCE
                                      ? "bg-emerald-600 text-white"
                                      : isShared
                                        ? "bg-amber-500 text-stone-950"
                                        : "border-border text-muted-foreground"
                                  )}
                                >
                                  {item}
                                </Badge>
                              );
                            })}
                        </div>
                      ) : (
                        <p className="text-[11px] italic text-muted-foreground">
                          Ainda não escolheu temáticas/mecânicas.
                        </p>
                      )}
                    </div>

                    {/* Bloco 3: Jogos em comum */}
                    {match.sharedGames.length > 0 && (
                      <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/25 p-2.5">
                        <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          <Dice5 className="size-3.5 text-primary" />
                          Jogos em comum ({match.sharedGames.length})
                        </p>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {match.sharedGames.slice(0, 4).map((g) => {
                            const meta = GAME_REASON_META[g.reason];
                            return (
                              <div
                                key={g.gameId}
                                className="flex items-center gap-2 rounded-lg border border-border bg-card p-1.5"
                              >
                                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded bg-muted/60 p-0.5">
                                  {g.coverUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={g.coverUrl}
                                      alt={g.title}
                                      className="size-full object-contain"
                                    />
                                  ) : (
                                    <Dice5 className="size-4 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[11px] font-semibold text-foreground">
                                    {g.title}
                                  </p>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      "mt-0.5 px-1 py-0 text-[9px]",
                                      meta.className
                                    )}
                                  >
                                    {meta.label}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2.5">
                  <Link
                    href={`/mensagens?user=${p.id}`}
                    className={cn(
                      buttonVariants({ size: "xs" }),
                      "gap-1.5 font-semibold"
                    )}
                  >
                    <MessageSquare className="size-3.5" />
                    Chamar para Jogar
                  </Link>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/perfil/${p.username}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" }),
                        "gap-1"
                      )}
                    >
                      <User className="size-3.5" />
                      Ver Perfil
                    </Link>
                    <Link
                      href="/mesas/nova"
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "xs" }),
                        "gap-1 text-primary"
                      )}
                    >
                      <PlusCircle className="size-3.5" />
                      Criar Mesa
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
        </div>
      )}
    </div>
  );
}
