"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarPlus,
  Dice5,
  Edit3,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import {
  createCompetitionAction,
  deleteRankingPointAction,
  updateCompetitionStatusAction,
  upsertRankingPointAction,
} from "@/actions/competicoes";
import { MONTHS_PT } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type {
  Competition,
  CompetitionStatus,
  CompetitionType,
  Game,
  Profile,
  RankingPoint,
  Team,
} from "@/types/database";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export interface AdminCompetitionItem extends Competition {
  game: Pick<Game, "id" | "title" | "cover_url"> | null;
}

export interface AdminRankingPointItem extends RankingPoint {
  profile: Pick<
    Profile,
    | "id"
    | "username"
    | "full_name"
    | "avatar_url"
    | "avatar_preset"
    | "neighborhood"
  > | null;
  team: Pick<Team, "id" | "name" | "avatar_url"> | null;
}

export type AdminProfileOption = Pick<
  Profile,
  | "id"
  | "username"
  | "full_name"
  | "avatar_url"
  | "avatar_preset"
  | "neighborhood"
  | "role"
>;

export type AdminTeamOption = Pick<
  Team,
  "id" | "name" | "avatar_url" | "captain_id"
>;

interface AdminCompeticoesClientProps {
  competitions: AdminCompetitionItem[];
  rankingPoints: AdminRankingPointItem[];
  profiles: AdminProfileOption[];
  teams: AdminTeamOption[];
  defaultMonth: number;
  defaultYear: number;
}

const STATUS_OPTIONS: Array<{
  value: CompetitionStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    value: "upcoming",
    label: "Em breve",
    badgeClass: "border-border bg-muted/60 text-muted-foreground",
  },
  {
    value: "active",
    label: "Em andamento",
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  {
    value: "finished",
    label: "Finalizada",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
];

function getInitials(label: string) {
  return label
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function AdminCompeticoesClient({
  competitions,
  rankingPoints,
  profiles,
  teams,
  defaultMonth,
  defaultYear,
}: AdminCompeticoesClientProps) {
  const router = useRouter();

  // Seleção da competição ativa para gerenciar pontuações
  const [selectedCompetitionId, setSelectedCompetitionId] = useState<string>(
    competitions[0]?.id ?? ""
  );

  // Formulário de nova competição
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [competitionType, setCompetitionType] =
    useState<CompetitionType>("individual");
  const [month, setMonth] = useState<number>(defaultMonth);
  const [year, setYear] = useState<string>(String(defaultYear));
  const [status, setStatus] = useState<CompetitionStatus>("active");
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [isCreatingComp, startCreatingComp] = useTransition();

  // Formulário de pontuação
  const [targetId, setTargetId] = useState<string>("");
  const [placement, setPlacement] = useState<string>("1");
  const [points, setPoints] = useState<string>("100");
  const [isSavingPoint, startSavingPoint] = useTransition();
  const [isUpdatingStatus, startUpdatingStatus] = useTransition();
  const [deletingPointId, setDeletingPointId] = useState<string | null>(null);

  const selectedCompetition = useMemo(
    () => competitions.find((c) => c.id === selectedCompetitionId) ?? null,
    [competitions, selectedCompetitionId]
  );

  const pointsForSelectedCompetition = useMemo(
    () =>
      rankingPoints.filter((rp) => rp.competition_id === selectedCompetitionId),
    [rankingPoints, selectedCompetitionId]
  );

  const selectedMonthLabel =
    MONTHS_PT.find((m) => m.value === month)?.label ?? String(month);
  const selectedStatusLabel =
    STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status;

  const selectedTargetLabel = useMemo(() => {
    if (!targetId || !selectedCompetition) return "";
    if (selectedCompetition.competition_type === "individual") {
      const p = profiles.find((item) => item.id === targetId);
      return p
        ? `${p.full_name || p.username} (@${p.username})`
        : "Jogador selecionado";
    }
    const t = teams.find((item) => item.id === targetId);
    return t ? t.name : "Equipe selecionada";
  }, [targetId, selectedCompetition, profiles, teams]);

  function handleSelectCompetition(compId: string) {
    setSelectedCompetitionId(compId);
    setTargetId("");
  }

  function handleCreateCompetition(e: React.FormEvent) {
    e.preventDefault();
    const parsedYear = Number(year);
    if (!Number.isInteger(parsedYear) || parsedYear < 2020 || parsedYear > 2100) {
      toast.error("Informe um ano válido entre 2020 e 2100.");
      return;
    }

    startCreatingComp(async () => {
      const result = await createCompetitionAction({
        title,
        description: description || undefined,
        competitionType,
        month,
        year: parsedYear,
        gameId: selectedGame?.id ?? null,
        status,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(`Etapa "${result.data.title}" criada com sucesso!`);
      setTitle("");
      setDescription("");
      setSelectedGame(null);
      setSelectedCompetitionId(result.data.id);
      setTargetId("");
      router.refresh();
    });
  }

  function handleUpdateStatus(newStatus: CompetitionStatus) {
    if (!selectedCompetition) return;
    startUpdatingStatus(async () => {
      const result = await updateCompetitionStatusAction(
        selectedCompetition.id,
        newStatus
      );
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Status da etapa atualizado!");
      router.refresh();
    });
  }

  function handleSavePoint(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCompetition) {
      toast.error("Selecione uma etapa primeiro.");
      return;
    }
    if (!targetId) {
      toast.error(
        selectedCompetition.competition_type === "individual"
          ? "Selecione um jogador para lançar os pontos."
          : "Selecione uma equipe para lançar os pontos."
      );
      return;
    }

    const parsedPoints = Number(points);
    if (!Number.isInteger(parsedPoints) || parsedPoints < 0) {
      toast.error("Informe uma pontuação inteira maior ou igual a zero.");
      return;
    }

    const parsedPlacement = placement.trim() ? Number(placement) : null;
    if (
      parsedPlacement !== null &&
      (!Number.isInteger(parsedPlacement) || parsedPlacement < 1)
    ) {
      toast.error("A colocação deve ser um número inteiro a partir de 1.");
      return;
    }

    startSavingPoint(async () => {
      const result = await upsertRankingPointAction({
        competitionId: selectedCompetition.id,
        targetType: selectedCompetition.competition_type,
        targetId,
        points: parsedPoints,
        placement: parsedPlacement,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Pontuação salva no ranking!");
      setTargetId("");
      router.refresh();
    });
  }

  async function handleDeletePoint(pointId: string) {
    setDeletingPointId(pointId);
    try {
      const result = await deleteRankingPointAction(pointId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Lançamento removido.");
      router.refresh();
    } finally {
      setDeletingPointId(null);
    }
  }

  function handleEditExistingPoint(rp: AdminRankingPointItem) {
    const id = rp.user_id ?? rp.team_id ?? "";
    setTargetId(id);
    setPoints(String(rp.points));
    setPlacement(rp.placement !== null ? String(rp.placement) : "");
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Painel de Competições LABG
            </h1>
            <p className="text-sm text-muted-foreground">
              Crie etapas mensais e lance pontuações oficiais da LABG (Mesa
              Aberta Manaus).
            </p>
          </div>
        </div>

        <Link
          href="/ranking"
          className={buttonVariants({ variant: "outline" })}
        >
          <ArrowLeft className="size-4" />
          Voltar para o Ranking
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Criar Etapa + Lista de Etapas */}
        <div className="space-y-6 lg:col-span-5">
          {/* Form Criar Etapa */}
          <Card className="overflow-visible">
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarPlus className="size-4 text-primary" />
                Nova Etapa Mensal
              </CardTitle>
              <CardDescription>
                Cadastre um torneio ou liga mensal individual ou em equipe.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleCreateCompetition} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="comp-title">Título da etapa *</Label>
                  <Input
                    id="comp-title"
                    required
                    minLength={3}
                    maxLength={120}
                    placeholder="Ex.: Copa Manaus de Catan — Etapa Abril"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={isCreatingComp}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="comp-desc">Descrição / Regras (opcional)</Label>
                  <Textarea
                    id="comp-desc"
                    rows={2}
                    maxLength={600}
                    placeholder="Formato suíço, critério de desempate, local..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={isCreatingComp}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Modalidade *</Label>
                    <Select
                      value={competitionType}
                      onValueChange={(val) => {
                        if (val === "individual" || val === "team") {
                          setCompetitionType(val);
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {competitionType === "individual"
                            ? "Individual"
                            : "Grupos / Equipes"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="individual">Individual</SelectItem>
                        <SelectItem value="team">Grupos / Equipes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Status inicial *</Label>
                    <Select
                      value={status}
                      onValueChange={(val) => {
                        if (
                          val === "upcoming" ||
                          val === "active" ||
                          val === "finished"
                        ) {
                          setStatus(val);
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{selectedStatusLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Mês *</Label>
                    <Select
                      value={String(month)}
                      onValueChange={(val) => {
                        if (val) setMonth(Number(val));
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{selectedMonthLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {MONTHS_PT.map((m) => (
                          <SelectItem key={m.value} value={String(m.value)}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="comp-year">Ano *</Label>
                    <Input
                      id="comp-year"
                      type="number"
                      min={2020}
                      max={2100}
                      required
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      disabled={isCreatingComp}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Jogo oficial (opcional)</Label>
                  {selectedGame ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Dice5 className="size-4 shrink-0 text-primary" />
                        <span className="truncate text-sm font-medium">
                          {selectedGame.title}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setSelectedGame(null)}
                        aria-label="Remover jogo selecionado"
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <GameSearchCombobox
                      placeholder="Buscar jogo no catálogo..."
                      onSelect={(game) => setSelectedGame(game)}
                      disabled={isCreatingComp}
                    />
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isCreatingComp}
                >
                  {isCreatingComp ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Plus className="size-4" />
                  )}
                  Criar Etapa Mensal
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Lista de Etapas Existentes */}
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="text-base">
                Etapas Cadastradas ({competitions.length})
              </CardTitle>
              <CardDescription>
                Clique em uma etapa para lançar ou editar pontuações.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 pt-4">
              {competitions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Nenhuma etapa cadastrada ainda. Crie a primeira acima.
                </p>
              ) : (
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {competitions.map((comp) => {
                    const isSelected = comp.id === selectedCompetitionId;
                    const monthLabel =
                      MONTHS_PT.find((m) => m.value === comp.month)?.label ??
                      comp.month;
                    const statusInfo = STATUS_OPTIONS.find(
                      (s) => s.value === comp.status
                    );

                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => handleSelectCompetition(comp.id)}
                        className={cn(
                          "w-full rounded-xl border p-3 text-left transition-all",
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                            : "border-border bg-background hover:bg-muted/40"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <Badge
                            variant="outline"
                            className={statusInfo?.badgeClass}
                          >
                            {statusInfo?.label ?? comp.status}
                          </Badge>
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {monthLabel}/{comp.year}
                          </span>
                        </div>
                        <p className="mt-1.5 font-semibold text-foreground">
                          {comp.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            {comp.competition_type === "individual" ? (
                              <User className="size-3" />
                            ) : (
                              <Users className="size-3" />
                            )}
                            {comp.competition_type === "individual"
                              ? "Individual"
                              : "Equipes"}
                          </span>
                          {comp.game && (
                            <span className="inline-flex items-center gap-1 truncate">
                              • <Dice5 className="size-3" />
                              {comp.game.title}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Coluna Direita: Gerenciar Etapa Selecionada e Pontuações */}
        <div className="space-y-6 lg:col-span-7">
          {!selectedCompetition ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Trophy className="mx-auto size-10 text-muted-foreground/60" />
                <h2 className="mt-3 text-base font-semibold text-foreground">
                  Selecione ou crie uma etapa
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Escolha uma competição na lista ao lado para alterar o status
                  e lançar as pontuações.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Cabeçalho da etapa selecionada + Alterar status */}
              <Card>
                <CardHeader className="border-b">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">
                          {selectedCompetition.competition_type === "individual"
                            ? "Individual"
                            : "Grupos / Equipes"}
                        </Badge>
                        <span className="text-xs font-medium text-muted-foreground">
                          {MONTHS_PT.find(
                            (m) => m.value === selectedCompetition.month
                          )?.label ?? selectedCompetition.month}{" "}
                          de {selectedCompetition.year}
                        </span>
                      </div>
                      <CardTitle className="text-lg">
                        {selectedCompetition.title}
                      </CardTitle>
                      {selectedCompetition.description && (
                        <CardDescription>
                          {selectedCompetition.description}
                        </CardDescription>
                      )}
                    </div>

                    <div className="w-full shrink-0 space-y-1 sm:w-44">
                      <Label className="text-xs text-muted-foreground">
                        Status da etapa
                      </Label>
                      <Select
                        value={selectedCompetition.status}
                        disabled={isUpdatingStatus}
                        onValueChange={(val) => {
                          if (
                            val === "upcoming" ||
                            val === "active" ||
                            val === "finished"
                          ) {
                            handleUpdateStatus(val);
                          }
                        }}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue>
                            {STATUS_OPTIONS.find(
                              (s) => s.value === selectedCompetition.status
                            )?.label ?? selectedCompetition.status}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardHeader>

                {/* Form Lançar / Editar Pontuação */}
                <CardContent className="pt-4">
                  <form onSubmit={handleSavePoint} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-12">
                      <div className="space-y-1.5 sm:col-span-6">
                        <Label>
                          {selectedCompetition.competition_type === "individual"
                            ? "Jogador *"
                            : "Equipe *"}
                        </Label>
                        <Select
                          value={targetId}
                          onValueChange={(val) => {
                            if (val) setTargetId(val);
                          }}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue
                              placeholder={
                                selectedCompetition.competition_type ===
                                "individual"
                                  ? "Selecione o jogador..."
                                  : "Selecione a equipe..."
                              }
                            >
                              {selectedTargetLabel || undefined}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {selectedCompetition.competition_type ===
                            "individual" ? (
                              profiles.length === 0 ? (
                                <SelectItem value="__empty" disabled>
                                  Nenhum jogador encontrado
                                </SelectItem>
                              ) : (
                                profiles.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.full_name || p.username} (@{p.username})
                                  </SelectItem>
                                ))
                              )
                            ) : teams.length === 0 ? (
                              <SelectItem value="__empty" disabled>
                                Nenhuma equipe cadastrada
                              </SelectItem>
                            ) : (
                              teams.map((t) => (
                                <SelectItem key={t.id} value={t.id}>
                                  {t.name}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5 sm:col-span-3">
                        <Label htmlFor="point-placement">Colocação (opcional)</Label>
                        <Input
                          id="point-placement"
                          type="number"
                          min={1}
                          max={1000}
                          placeholder="Ex.: 1"
                          value={placement}
                          onChange={(e) => setPlacement(e.target.value)}
                          disabled={isSavingPoint}
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-3">
                        <Label htmlFor="point-value">Pontos *</Label>
                        <Input
                          id="point-value"
                          type="number"
                          min={0}
                          max={100000}
                          required
                          placeholder="Ex.: 100"
                          value={points}
                          onChange={(e) => setPoints(e.target.value)}
                          disabled={isSavingPoint}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        Se o participante já tiver pontuação nesta etapa, ela será
                        atualizada automaticamente.
                      </p>
                      <Button type="submit" disabled={isSavingPoint}>
                        {isSavingPoint && (
                          <Loader2 className="size-4 animate-spin" />
                        )}
                        Salvar Pontuação
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              {/* Tabela de Pontuações Lançadas */}
              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="text-base">
                    Pontuações Lançadas ({pointsForSelectedCompetition.length})
                  </CardTitle>
                  <CardDescription>
                    Resultados já contabilizados nas views de ranking mensal e
                    anual.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {pointsForSelectedCompetition.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                      Nenhuma pontuação lançada para esta etapa ainda.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground uppercase">
                          <tr>
                            <th className="px-4 py-3 font-semibold">
                              Colocação
                            </th>
                            <th className="px-4 py-3 font-semibold">
                              Participante
                            </th>
                            <th className="px-4 py-3 text-right font-semibold">
                              Pontos
                            </th>
                            <th className="px-4 py-3 text-right font-semibold">
                              Ações
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {pointsForSelectedCompetition.map((rp) => {
                            const label = rp.profile
                              ? rp.profile.full_name || rp.profile.username
                              : rp.team?.name || "Participante";
                            const avatarUrl =
                              rp.profile?.avatar_url ??
                              rp.team?.avatar_url ??
                              undefined;

                            return (
                              <tr
                                key={rp.id}
                                className="transition-colors hover:bg-muted/30"
                              >
                                <td className="px-4 py-3 font-medium">
                                  {rp.placement ? (
                                    <Badge
                                      variant={
                                        rp.placement === 1
                                          ? "default"
                                          : "secondary"
                                      }
                                      className={
                                        rp.placement === 1
                                          ? "bg-amber-500 font-semibold text-amber-950"
                                          : ""
                                      }
                                    >
                                      {rp.placement}º lugar
                                    </Badge>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">
                                      —
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2.5">
                                    {rp.profile ? (
                                      <PlayerAvatar
                                        name={label}
                                        avatarUrl={rp.profile.avatar_url}
                                        avatarPreset={rp.profile.avatar_preset}
                                        size="sm"
                                      />
                                    ) : (
                                      <Avatar size="sm">
                                        <AvatarImage
                                          src={avatarUrl}
                                          alt={label}
                                        />
                                        <AvatarFallback className="text-[10px]">
                                          {getInitials(label)}
                                        </AvatarFallback>
                                      </Avatar>
                                    )}
                                    <div className="min-w-0">
                                      <p className="truncate font-medium text-foreground">
                                        {label}
                                      </p>
                                      {rp.profile && (
                                        <p className="truncate text-xs text-muted-foreground">
                                          @{rp.profile.username}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right font-bold text-primary">
                                  {rp.points} pts
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      title="Editar pontuação"
                                      onClick={() => handleEditExistingPoint(rp)}
                                    >
                                      <Edit3 className="size-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                      title="Excluir lançamento"
                                      disabled={deletingPointId === rp.id}
                                      onClick={() => handleDeletePoint(rp.id)}
                                    >
                                      {deletingPointId === rp.id ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="size-3.5" />
                                      )}
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
