"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  Crown,
  Dice5,
  MapPin,
  Medal,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { MONTHS_PT } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type {
  AnnualIndividualRanking,
  AnnualTeamRanking,
  Competition,
  CompetitionStatus,
  Game,
  MonthlyIndividualRanking,
  MonthlyTeamRanking,
} from "@/types/database";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamsDialog, type TeamWithMembers } from "./teams-dialog";

export interface CompetitionWithGame extends Competition {
  game: Pick<Game, "id" | "title" | "cover_url"> | null;
}

interface RankingViewProps {
  selectedMonth: number;
  selectedYear: number;
  availableYears: number[];
  monthlyIndividual: MonthlyIndividualRanking[];
  monthlyTeam: MonthlyTeamRanking[];
  annualIndividual: AnnualIndividualRanking[];
  annualTeam: AnnualTeamRanking[];
  competitions: CompetitionWithGame[];
  teams: TeamWithMembers[];
  currentUserId: string | null;
  isStaff: boolean;
}

type CategoryTab = "individual" | "team";
type PeriodMode = "monthly" | "annual";

const COMPETITION_STATUS_META: Record<
  CompetitionStatus,
  { label: string; className: string }
> = {
  upcoming: {
    label: "Em breve",
    className: "border-border bg-muted/60 text-muted-foreground",
  },
  active: {
    label: "Em andamento",
    className: "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  finished: {
    label: "Finalizada",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
};

function getInitials(label: string) {
  return label
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function PodiumRankBadge({ position }: { position: number }) {
  if (position === 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-amber-950 shadow-xs">
        <Crown className="size-3.5" />
        1º Lugar
      </span>
    );
  }
  if (position === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-300 px-2.5 py-0.5 text-xs font-bold text-slate-950 shadow-xs">
        <Medal className="size-3.5" />
        2º Lugar
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-700 px-2.5 py-0.5 text-xs font-bold text-amber-50 shadow-xs">
      <Award className="size-3.5" />
      3º Lugar
    </span>
  );
}

export function RankingView({
  selectedMonth,
  selectedYear,
  availableYears,
  monthlyIndividual,
  monthlyTeam,
  annualIndividual,
  annualTeam,
  competitions,
  teams,
  currentUserId,
  isStaff,
}: RankingViewProps) {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryTab>("individual");
  const [periodMode, setPeriodMode] = useState<PeriodMode>("monthly");
  const [teamsDialogOpen, setTeamsDialogOpen] = useState(false);

  const selectedMonthLabel =
    MONTHS_PT.find((m) => m.value === selectedMonth)?.label ??
    String(selectedMonth);

  const teamsById = new Map(teams.map((t) => [t.id, t]));

  function navigatePeriod(month: number, year: number) {
    router.push(`/ranking?mes=${month}&ano=${year}`);
  }

  const individualEntries =
    periodMode === "monthly" ? monthlyIndividual : annualIndividual;
  const teamEntries = periodMode === "monthly" ? monthlyTeam : annualTeam;

  function renderIndividualPodium(
    entries: Array<MonthlyIndividualRanking | AnnualIndividualRanking>
  ) {
    const top3 = entries.slice(0, 3);
    if (top3.length === 0) return null;

    // Ordem visual no desktop: 2º, 1º, 3º (se houver 3)
    const orderedSlots =
      top3.length === 3
        ? [
            { item: top3[1], slotIndex: 1, orderClass: "md:order-1 md:mt-5" },
            { item: top3[0], slotIndex: 0, orderClass: "md:order-2" },
            { item: top3[2], slotIndex: 2, orderClass: "md:order-3 md:mt-8" },
          ]
        : top3.map((item, idx) => ({
            item,
            slotIndex: idx,
            orderClass: "",
          }));

    return (
      <div className="grid gap-4 md:grid-cols-3 md:items-end">
        {orderedSlots.map(({ item, slotIndex, orderClass }) => {
          const displayName = item.full_name || item.username;
          const visualPos = slotIndex + 1;
          const cardTheme =
            visualPos === 1
              ? "border-amber-500/50 bg-gradient-to-b from-amber-500/15 via-card to-card ring-1 ring-amber-500/25"
              : visualPos === 2
                ? "border-slate-400/40 bg-gradient-to-b from-slate-400/15 via-card to-card"
                : "border-amber-700/50 bg-gradient-to-b from-amber-700/15 via-card to-card";

          return (
            <Card
              key={item.user_id}
              className={cn(
                "relative overflow-hidden text-center shadow-sm transition-transform hover:-translate-y-0.5",
                cardTheme,
                orderClass
              )}
            >
              <CardContent className="flex flex-col items-center gap-3 pt-5 pb-5">
                <PodiumRankBadge position={item.rank_position} />

                <Link
                  href={`/perfil/${item.username}`}
                  className="group flex flex-col items-center gap-2"
                >
                  <PlayerAvatar
                    name={displayName}
                    avatarUrl={item.avatar_url}
                    size="lg"
                    className={cn(
                      "ring-2 ring-offset-2 ring-offset-background",
                      visualPos === 1
                        ? "size-16 ring-amber-400"
                        : visualPos === 2
                          ? "size-14 ring-slate-300"
                          : "size-14 ring-amber-600"
                    )}
                  />

                  <div>
                    <p className="text-base font-bold text-foreground group-hover:text-primary group-hover:underline">
                      {displayName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      @{item.username}
                    </p>
                  </div>
                </Link>

                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                  <MapPin className="size-3 text-primary" />
                  {item.neighborhood}
                </span>

                <div className="mt-1 grid w-full grid-cols-3 divide-x divide-border rounded-lg border border-border bg-background/80 py-2">
                  <div>
                    <p className="text-lg font-extrabold text-primary">
                      {item.total_points}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Pontos</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">
                      {item.wins}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.wins === 1 ? "Vitória" : "Vitórias"}
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">
                      {item.competitions_played}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Etapas</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  function renderTeamPodium(
    entries: Array<MonthlyTeamRanking | AnnualTeamRanking>
  ) {
    const top3 = entries.slice(0, 3);
    if (top3.length === 0) return null;

    const orderedSlots =
      top3.length === 3
        ? [
            { item: top3[1], slotIndex: 1, orderClass: "md:order-1 md:mt-5" },
            { item: top3[0], slotIndex: 0, orderClass: "md:order-2" },
            { item: top3[2], slotIndex: 2, orderClass: "md:order-3 md:mt-8" },
          ]
        : top3.map((item, idx) => ({
            item,
            slotIndex: idx,
            orderClass: "",
          }));

    return (
      <div className="grid gap-4 md:grid-cols-3 md:items-end">
        {orderedSlots.map(({ item, slotIndex, orderClass }) => {
          const teamDetails = teamsById.get(item.team_id);
          const members = teamDetails?.team_members ?? [];
          const visualPos = slotIndex + 1;
          const cardTheme =
            visualPos === 1
              ? "border-amber-500/50 bg-gradient-to-b from-amber-500/15 via-card to-card ring-1 ring-amber-500/25"
              : visualPos === 2
                ? "border-slate-400/40 bg-gradient-to-b from-slate-400/15 via-card to-card"
                : "border-amber-700/50 bg-gradient-to-b from-amber-700/15 via-card to-card";

          return (
            <Card
              key={item.team_id}
              className={cn(
                "relative overflow-hidden text-center shadow-sm transition-transform hover:-translate-y-0.5",
                cardTheme,
                orderClass
              )}
            >
              <CardContent className="flex flex-col items-center gap-3 pt-5 pb-5">
                <PodiumRankBadge position={item.rank_position} />

                <Avatar
                  size="lg"
                  className={cn(
                    "ring-2 ring-offset-2 ring-offset-background",
                    visualPos === 1
                      ? "size-16 ring-amber-400"
                      : visualPos === 2
                        ? "size-14 ring-slate-300"
                        : "size-14 ring-amber-600"
                  )}
                >
                  <AvatarImage
                    src={item.avatar_url ?? undefined}
                    alt={item.team_name}
                  />
                  <AvatarFallback className="bg-primary/10 text-base font-bold text-primary">
                    {getInitials(item.team_name)}
                  </AvatarFallback>
                </Avatar>

                <div>
                  <p className="text-base font-bold text-foreground">
                    {item.team_name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {members.length > 0
                      ? `${members.length} ${
                          members.length === 1 ? "integrante" : "integrantes"
                        }`
                      : "Equipe oficial"}
                  </p>
                </div>

                {members.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1">
                    {members.slice(0, 4).map((m) => (
                      <Badge
                        key={m.id}
                        variant="outline"
                        className="bg-background text-[11px]"
                      >
                        @{m.profile?.username ?? "jogador"}
                      </Badge>
                    ))}
                    {members.length > 4 && (
                      <Badge variant="secondary" className="text-[11px]">
                        +{members.length - 4}
                      </Badge>
                    )}
                  </div>
                )}

                <div className="mt-1 grid w-full grid-cols-3 divide-x divide-border rounded-lg border border-border bg-background/80 py-2">
                  <div>
                    <p className="text-lg font-extrabold text-primary">
                      {item.total_points}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Pontos</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">
                      {item.wins}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.wins === 1 ? "Vitória" : "Vitórias"}
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">
                      {item.competitions_played}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Etapas</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <Trophy className="size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Ranking Oficial da LABG
                </h1>
                <Badge
                  variant="outline"
                  className="border-amber-500/40 bg-amber-500/15 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                >
                  Liga Amazonense de Board Game
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Pontuação das etapas mensais e classificação geral da temporada{" "}
                {selectedYear} (Premiação de Fim de Ano).
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setTeamsDialogOpen(true)}
          >
            <Users className="size-4 text-primary" />
            Gerenciar Equipes
          </Button>

          {isStaff && (
            <Link
              href="/admin/competicoes"
              className={buttonVariants({ variant: "default" })}
            >
              <ShieldCheck className="size-4" />
              Admin Competições
            </Link>
          )}
        </div>
      </div>

      {/* Controles de Período e Abas */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Alternância Mensal vs Anual */}
          <div className="inline-flex w-full rounded-xl border border-border bg-muted/60 p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setPeriodMode("monthly")}
              className={cn(
                "flex-1 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all sm:flex-initial",
                periodMode === "monthly"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode("annual")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all sm:flex-initial",
                periodMode === "annual"
                  ? "bg-amber-500 font-semibold text-amber-950 shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sparkles className="size-3.5" />
              Geral da Temporada (Anual)
            </button>
          </div>

          {/* Seletores de Mês e Ano */}
          <div className="flex flex-wrap items-center gap-2">
            {periodMode === "monthly" && (
              <Select
                value={String(selectedMonth)}
                onValueChange={(val) => {
                  if (val) navigatePeriod(Number(val), selectedYear);
                }}
              >
                <SelectTrigger className="w-40 bg-background">
                  <SelectValue placeholder="Mês">
                    {selectedMonthLabel}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {MONTHS_PT.map((m) => (
                    <SelectItem key={m.value} value={String(m.value)}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select
              value={String(selectedYear)}
              onValueChange={(val) => {
                if (val) navigatePeriod(selectedMonth, Number(val));
              }}
            >
              <SelectTrigger className="w-28 bg-background">
                <SelectValue placeholder="Ano">{selectedYear}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableYears.map((yr) => (
                  <SelectItem key={yr} value={String(yr)}>
                    {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Banner explicativo da Temporada Anual */}
      {periodMode === "annual" && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-emerald-500/15 p-4 sm:flex-row sm:items-center">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/20 text-amber-700 dark:text-amber-300 shadow-xs">
            <Crown className="size-6" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-amber-800 dark:text-amber-200 sm:text-base">
              Temporada {selectedYear} LABG — Premiação de Fim de Ano
            </h2>
            <p className="text-xs leading-relaxed text-amber-100/80 sm:text-sm">
              A soma automática dos pontos conquistados em todas as etapas
              mensais de {selectedYear} da Liga Amazonense de Board Game define
              os campeões gerais da temporada manauara para a premiação de
              encerramento do ano.
            </p>
          </div>
        </div>
      )}

      {/* Abas Principais: Individual e Grupos / Equipes */}
      <Tabs
        value={category}
        onValueChange={(val) => setCategory(val as CategoryTab)}
        className="space-y-6"
      >
        <TabsList className="h-10 w-full sm:w-fit">
          <TabsTrigger value="individual" className="px-4">
            <User className="size-4" />
            Individual
          </TabsTrigger>
          <TabsTrigger value="team" className="px-4">
            <Users className="size-4" />
            Grupos / Equipes
          </TabsTrigger>
        </TabsList>

        {/* ABA INDIVIDUAL */}
        <TabsContent value="individual" className="space-y-6">
          {individualEntries.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Trophy className="mx-auto size-10 text-muted-foreground/60" />
                <h3 className="mt-3 text-base font-semibold text-foreground">
                  Nenhuma pontuação individual registrada
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {periodMode === "monthly"
                    ? `Ainda não há resultados individuais lançados para ${selectedMonthLabel} de ${selectedYear}.`
                    : `Ainda não há resultados individuais acumulados na temporada ${selectedYear}.`}
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {renderIndividualPodium(individualEntries)}

              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="text-base">
                    Classificação Completa —{" "}
                    {periodMode === "monthly"
                      ? `${selectedMonthLabel} ${selectedYear}`
                      : `Temporada ${selectedYear}`}
                  </CardTitle>
                  <CardDescription>
                    {individualEntries.length}{" "}
                    {individualEntries.length === 1
                      ? "jogador pontuado"
                      : "jogadores pontuados"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground uppercase">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Posição</th>
                          <th className="px-4 py-3 font-semibold">Jogador</th>
                          <th className="px-4 py-3 text-center font-semibold">
                            Etapas
                          </th>
                          {periodMode === "annual" && (
                            <th className="px-4 py-3 text-center font-semibold">
                              Meses
                            </th>
                          )}
                          <th className="px-4 py-3 text-center font-semibold">
                            Vitórias
                          </th>
                          <th className="px-4 py-3 text-right font-semibold">
                            Total de Pontos
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {individualEntries.map((row) => {
                          const displayName = row.full_name || row.username;
                          const isTop3 = row.rank_position <= 3;

                          return (
                            <tr
                              key={row.user_id}
                              className="transition-colors hover:bg-muted/30"
                            >
                              <td className="px-4 py-3 font-semibold">
                                <span
                                  className={cn(
                                    "inline-flex size-7 items-center justify-center rounded-full text-xs font-bold",
                                    row.rank_position === 1 &&
                                      "bg-amber-500 text-amber-950",
                                    row.rank_position === 2 &&
                                      "bg-slate-300 text-slate-950",
                                    row.rank_position === 3 &&
                                      "bg-amber-700 text-amber-50",
                                    !isTop3 && "bg-muted text-muted-foreground"
                                  )}
                                >
                                  #{row.rank_position}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <Link
                                  href={`/perfil/${row.username}`}
                                  className="group flex items-center gap-3"
                                >
                                  <PlayerAvatar
                                    name={displayName}
                                    avatarUrl={row.avatar_url}
                                    size="default"
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-foreground group-hover:text-primary group-hover:underline">
                                      {displayName}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                      @{row.username} • {row.neighborhood}
                                    </p>
                                  </div>
                                </Link>
                              </td>
                              <td className="px-4 py-3 text-center text-muted-foreground">
                                {row.competitions_played}
                              </td>
                              {periodMode === "annual" &&
                                "months_participated" in row && (
                                  <td className="px-4 py-3 text-center text-muted-foreground">
                                    {row.months_participated}
                                  </td>
                                )}
                              <td className="px-4 py-3 text-center font-medium">
                                {row.wins > 0 ? (
                                  <Badge
                                    variant="outline"
                                    className="border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                  >
                                    {row.wins}
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground">0</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="text-base font-bold text-primary">
                                  {row.total_points}
                                </span>{" "}
                                <span className="text-xs text-muted-foreground">
                                  pts
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* ABA GRUPOS / EQUIPES */}
        <TabsContent value="team" className="space-y-6">
          {teamEntries.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Users className="mx-auto size-10 text-muted-foreground/60" />
                <h3 className="mt-3 text-base font-semibold text-foreground">
                  Nenhuma pontuação de equipe registrada
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {periodMode === "monthly"
                    ? `Ainda não há resultados em grupo lançados para ${selectedMonthLabel} de ${selectedYear}.`
                    : `Ainda não há resultados em grupo acumulados na temporada ${selectedYear}.`}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => setTeamsDialogOpen(true)}
                >
                  <Users className="size-4" />
                  Ver ou criar equipes
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {renderTeamPodium(teamEntries)}

              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="text-base">
                    Classificação de Grupos / Equipes —{" "}
                    {periodMode === "monthly"
                      ? `${selectedMonthLabel} ${selectedYear}`
                      : `Temporada ${selectedYear}`}
                  </CardTitle>
                  <CardDescription>
                    {teamEntries.length}{" "}
                    {teamEntries.length === 1
                      ? "equipe pontuada"
                      : "equipes pontuadas"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground uppercase">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Posição</th>
                          <th className="px-4 py-3 font-semibold">Equipe</th>
                          <th className="px-4 py-3 text-center font-semibold">
                            Etapas
                          </th>
                          {periodMode === "annual" && (
                            <th className="px-4 py-3 text-center font-semibold">
                              Meses
                            </th>
                          )}
                          <th className="px-4 py-3 text-center font-semibold">
                            Vitórias
                          </th>
                          <th className="px-4 py-3 text-right font-semibold">
                            Total de Pontos
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {teamEntries.map((row) => {
                          const teamInfo = teamsById.get(row.team_id);
                          const members = teamInfo?.team_members ?? [];
                          const isTop3 = row.rank_position <= 3;

                          return (
                            <tr
                              key={row.team_id}
                              className="transition-colors hover:bg-muted/30"
                            >
                              <td className="px-4 py-3 font-semibold">
                                <span
                                  className={cn(
                                    "inline-flex size-7 items-center justify-center rounded-full text-xs font-bold",
                                    row.rank_position === 1 &&
                                      "bg-amber-500 text-amber-950",
                                    row.rank_position === 2 &&
                                      "bg-slate-300 text-slate-950",
                                    row.rank_position === 3 &&
                                      "bg-amber-700 text-amber-50",
                                    !isTop3 && "bg-muted text-muted-foreground"
                                  )}
                                >
                                  #{row.rank_position}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <Avatar size="default">
                                    <AvatarImage
                                      src={row.avatar_url ?? undefined}
                                      alt={row.team_name}
                                    />
                                    <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                                      {getInitials(row.team_name)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-foreground">
                                      {row.team_name}
                                    </p>
                                    {members.length > 0 && (
                                      <p className="truncate text-xs text-muted-foreground">
                                        {members
                                          .map(
                                            (m) =>
                                              `@${m.profile?.username ?? "jogador"}`
                                          )
                                          .join(", ")}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-center text-muted-foreground">
                                {row.competitions_played}
                              </td>
                              {periodMode === "annual" &&
                                "months_participated" in row && (
                                  <td className="px-4 py-3 text-center text-muted-foreground">
                                    {row.months_participated}
                                  </td>
                                )}
                              <td className="px-4 py-3 text-center font-medium">
                                {row.wins > 0 ? (
                                  <Badge
                                    variant="outline"
                                    className="border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                  >
                                    {row.wins}
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground">0</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="text-base font-bold text-primary">
                                  {row.total_points}
                                </span>{" "}
                                <span className="text-xs text-muted-foreground">
                                  pts
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Competições do Mês Selecionado */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="size-4 text-primary" />
                Etapas Oficiais LABG — {selectedMonthLabel} de {selectedYear}
              </CardTitle>
              <CardDescription>
                Torneios oficiais da Liga Amazonense de Board Game
                contabilizados no ranking mensal e anual.
              </CardDescription>
            </div>
            <Badge variant="secondary">
              {competitions.length}{" "}
              {competitions.length === 1 ? "etapa" : "etapas"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {competitions.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhuma competição cadastrada para {selectedMonthLabel} de{" "}
              {selectedYear}.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {competitions.map((comp) => {
                const statusMeta = COMPETITION_STATUS_META[comp.status];
                return (
                  <div
                    key={comp.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-background p-3.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="outline" className={statusMeta.className}>
                          {statusMeta.label}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px]">
                          {comp.competition_type === "individual"
                            ? "Individual"
                            : "Grupos / Equipes"}
                        </Badge>
                      </div>
                      <h4 className="font-semibold text-foreground">
                        {comp.title}
                      </h4>
                      {comp.description && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {comp.description}
                        </p>
                      )}
                    </div>

                    {comp.game && (
                      <div className="mt-1 flex items-center gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
                        <Dice5 className="size-3.5 text-primary" />
                        <span>Jogo:</span>
                        <span className="font-medium text-foreground">
                          {comp.game.title}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Equipes Ativas da Comunidade */}
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-primary" />
                Equipes Registradas ({teams.length})
              </CardTitle>
              <CardDescription>
                Grupos formados pela comunidade para disputar etapas em equipe.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTeamsDialogOpen(true)}
            >
              Gerenciar Equipes
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {teams.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Nenhuma equipe formada ainda. Clique em &ldquo;Gerenciar
              Equipes&rdquo; para criar a primeira!
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {teams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-xl border border-border bg-background p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-foreground">
                      {team.name}
                    </h4>
                    <Badge variant="secondary" className="shrink-0 text-[11px]">
                      {team.team_members.length} jog.
                    </Badge>
                  </div>
                  {team.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {team.description}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {team.team_members.map((m) => (
                      <Link
                        key={m.id}
                        href={
                          m.profile ? `/perfil/${m.profile.username}` : "#"
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-muted/80"
                      >
                        @{m.profile?.username ?? "jogador"}
                        {m.user_id === team.captain_id && (
                          <Crown className="size-2.5 text-amber-400" />
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Gerenciar Equipes */}
      <TeamsDialog
        open={teamsDialogOpen}
        onOpenChange={setTeamsDialogOpen}
        teams={teams}
        currentUserId={currentUserId}
        isStaff={isStaff}
      />
    </div>
  );
}
