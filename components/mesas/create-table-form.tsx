"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  CalendarClock,
  Dice5,
  Loader2,
  Lock,
  MapPin,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { createTableAction } from "@/actions/mesas";
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_OPTIONS,
  MANAUS_NEIGHBORHOODS,
} from "@/lib/constants/manaus";
import type { Game, TableDifficulty } from "@/types/database";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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

interface CreateTableFormProps {
  defaultNeighborhood?: string;
}

export function CreateTableForm({ defaultNeighborhood }: CreateTableFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const initialNeighborhood = MANAUS_NEIGHBORHOODS.includes(
    defaultNeighborhood as (typeof MANAUS_NEIGHBORHOODS)[number]
  )
    ? (defaultNeighborhood as string)
    : "Adrianópolis";

  const [selectedGames, setSelectedGames] = useState<Game[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] =
    useState("120");
  const [maxPlayers, setMaxPlayers] = useState("4");
  const [difficulty, setDifficulty] = useState<TableDifficulty>("medium");
  const [neighborhood, setNeighborhood] = useState(initialNeighborhood);
  const [fullAddress, setFullAddress] = useState("");

  function handleAddGame(game: Game) {
    setSelectedGames((prev) => {
      if (prev.some((item) => item.id === game.id)) {
        return prev;
      }
      return [...prev, game];
    });
  }

  function handleRemoveGame(gameId: string) {
    setSelectedGames((prev) => prev.filter((item) => item.id !== gameId));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (selectedGames.length === 0) {
      toast.error("Selecione pelo menos 1 jogo para vincular à mesa.");
      return;
    }

    if (!scheduledAt) {
      toast.error("Informe a data e o horário da partida.");
      return;
    }

    const parsedDate = new Date(scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      toast.error("Data e horário inválidos.");
      return;
    }

    const playersNumber = Number(maxPlayers);
    if (
      Number.isNaN(playersNumber) ||
      playersNumber < 2 ||
      playersNumber > 30
    ) {
      toast.error("O total de vagas deve estar entre 2 e 30 jogadores.");
      return;
    }

    const durationNumber = estimatedDurationMinutes.trim()
      ? Number(estimatedDurationMinutes)
      : null;

    if (
      durationNumber !== null &&
      (Number.isNaN(durationNumber) || durationNumber < 15)
    ) {
      toast.error("A duração estimada deve ser de pelo menos 15 minutos.");
      return;
    }

    startTransition(async () => {
      const result = await createTableAction({
        title,
        description: description.trim() || undefined,
        scheduledAt: parsedDate.toISOString(),
        estimatedDurationMinutes: durationNumber,
        maxPlayers: Math.trunc(playersNumber),
        difficulty,
        neighborhood,
        fullAddress,
        gameIds: selectedGames.map((g) => g.id),
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Mesa criada com sucesso!");
      router.push(`/mesas/${result.data.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. Jogos da Mesa */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Dice5 className="size-5 text-primary" />
            Jogos da Mesa
          </CardTitle>
          <CardDescription>
            Busque em português e adicione um ou mais jogos previstos para a
            sessão. Caso não encontre, você pode cadastrar manualmente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <GameSearchCombobox
            onSelect={handleAddGame}
            selectedGameIds={selectedGames.map((g) => g.id)}
            disabled={isPending}
          />

          {selectedGames.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {selectedGames.map((game) => (
                <div
                  key={game.id}
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 py-1.5 pr-2 pl-1.5"
                >
                  <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-card">
                    {game.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={game.cover_url}
                        alt={game.title}
                        className="size-full object-cover"
                      />
                    ) : (
                      <Dice5 className="size-4 text-muted-foreground" />
                    )}
                  </div>
                  <span className="max-w-48 truncate text-sm font-medium text-foreground">
                    {game.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveGame(game.id)}
                    disabled={isPending}
                    aria-label={`Remover ${game.title}`}
                    className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Nenhum jogo selecionado ainda. Adicione pelo menos 1 jogo acima.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 2. Detalhes da Partida */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="size-5 text-primary" />
            Detalhes da Partida
          </CardTitle>
          <CardDescription>
            Informe quando será a mesa, o ritmo de jogo e quantos jogadores
            podem participar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="table-title">Título da mesa *</Label>
            <Input
              id="table-title"
              required
              minLength={3}
              maxLength={120}
              placeholder="Ex.: Sexta de Eurogames no Parque 10"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="table-description">
              Descrição e observações (opcional)
            </Label>
            <Textarea
              id="table-description"
              rows={3}
              maxLength={2000}
              placeholder="Ex.: Iniciantes são bem-vindos! Explico as regras na hora. Cada um pode levar um lanche ou bebida."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="table-scheduled-at">
                Data e horário (Manaus) *
              </Label>
              <Input
                id="table-scheduled-at"
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="table-duration">Duração estimada (min)</Label>
              <Input
                id="table-duration"
                type="number"
                min={15}
                max={1440}
                step={5}
                placeholder="120"
                value={estimatedDurationMinutes}
                onChange={(e) => setEstimatedDurationMinutes(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="table-max-players">Total de vagas *</Label>
              <div className="relative">
                <Users className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="table-max-players"
                  type="number"
                  required
                  min={2}
                  max={30}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(e.target.value)}
                  disabled={isPending}
                  className="pl-9"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Inclui você como anfitrião (2 a 30).
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Nível de complexidade / Dificuldade *</Label>
            <Select
              value={difficulty}
              onValueChange={(value) => {
                if (
                  value === "light" ||
                  value === "medium" ||
                  value === "heavy"
                ) {
                  setDifficulty(value);
                }
              }}
              disabled={isPending}
            >
              <SelectTrigger className="w-full sm:w-80">
                <SelectValue>
                  {(val: string | null) => {
                    if (val === "light" || val === "medium" || val === "heavy") {
                      return DIFFICULTY_LABELS[val];
                    }
                    return "Selecione a dificuldade";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {DIFFICULTY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex flex-col">
                      <span className="font-medium">{option.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* 3. Localização e Privacidade */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-5 text-primary" />
            Localização e Privacidade
          </CardTitle>
          <CardDescription>
            Apenas o bairro aparece na vitrine pública. O endereço exato fica
            protegido no servidor.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Bairro público em Manaus *</Label>
            <Select
              value={neighborhood}
              onValueChange={(value) => {
                if (value) setNeighborhood(value);
              }}
              disabled={isPending}
            >
              <SelectTrigger className="w-full sm:w-80">
                <SelectValue>
                  {(val: string | null) => val || "Selecione o bairro"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {MANAUS_NEIGHBORHOODS.map((bairro) => (
                  <SelectItem key={bairro} value={bairro}>
                    {bairro}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="table-full-address" className="flex items-center gap-1.5">
              <Lock className="size-3.5 text-primary" />
              Endereço exato privado *
            </Label>
            <Input
              id="table-full-address"
              required
              minLength={5}
              maxLength={300}
              placeholder="Ex.: Rua Acre, 120, Condomínio Rio Negro, Bloco B, Apto 302 (ou nome do café/luderia)"
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              disabled={isPending}
            />
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-50/70 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <p>
                <strong>Visível apenas para você e jogadores aprovados.</strong>{" "}
                Visitantes e solicitantes pendentes veem somente o bairro{" "}
                <strong>{neighborhood}</strong> até você aprovar a entrada na
                mesa.
              </p>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link
            href="/mesas"
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Publicar Mesa
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
