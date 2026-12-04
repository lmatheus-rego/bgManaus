"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  CalendarClock,
  CheckCircle2,
  Dice5,
  EyeOff,
  Globe,
  Home,
  Loader2,
  Lock,
  MapPin,
  Sparkles,
  Swords,
  Users,
  X,
} from "lucide-react";
import { createTableAction } from "@/actions/mesas";
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_OPTIONS,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  TABLE_CATEGORY_OPTIONS,
  isValidManausNeighborhood,
  normalizeNeighborhood,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type {
  AddressVisibility,
  Game,
  TableCategory,
  TableDifficulty,
} from "@/types/database";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";

interface CreateTableFormProps {
  defaultNeighborhood?: string;
  defaultAddress?: string | null;
}

const COMPACT_VISIBILITY_OPTIONS: Array<{
  value: AddressVisibility;
  label: string;
  hint: string;
}> = [
  {
    value: "approved",
    label: "Só para aprovados",
    hint: "Liberado ao confirmar vaga",
  },
  {
    value: "neighborhood_only",
    label: "Apenas o bairro",
    hint: "Local combinado no chat",
  },
  {
    value: "public",
    label: "Endereço público",
    hint: "Luderias e locais abertos",
  },
];

export function CreateTableForm({
  defaultNeighborhood,
  defaultAddress,
}: CreateTableFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const normalizedDefault = defaultNeighborhood
    ? normalizeNeighborhood(defaultNeighborhood)
    : "";
  const initialNeighborhood =
    normalizedDefault && isValidManausNeighborhood(normalizedDefault)
      ? normalizedDefault
      : "Adrianópolis";

  const savedAddress = defaultAddress?.trim() || null;

  const [category, setCategory] = useState<TableCategory>("boardgame");
  const [decideOnSpot, setDecideOnSpot] = useState(false);
  const [selectedGames, setSelectedGames] = useState<Game[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] =
    useState("120");
  const [maxPlayers, setMaxPlayers] = useState("4");
  const [difficulty, setDifficulty] = useState<TableDifficulty>("medium");
  const [neighborhood, setNeighborhood] = useState(initialNeighborhood);
  const [addressVisibility, setAddressVisibility] =
    useState<AddressVisibility>("approved");
  const [fullAddress, setFullAddress] = useState("");

  function handleAddGame(game: Game) {
    setDecideOnSpot(false);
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

  function handleToggleDecideOnSpot() {
    setDecideOnSpot((prev) => {
      const next = !prev;
      if (next) {
        setSelectedGames([]);
      }
      return next;
    });
  }

  function handleUseSavedAddress() {
    if (!savedAddress) return;
    setFullAddress(savedAddress);
    toast.success("Endereço salvo preenchido.");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!scheduledAt) {
      toast.error("Informe a data e o horário da mesa.");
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
      toast.error("Total de vagas deve ser entre 2 e 30.");
      return;
    }

    const durationNumber = estimatedDurationMinutes.trim()
      ? Number(estimatedDurationMinutes)
      : null;

    if (
      durationNumber !== null &&
      (Number.isNaN(durationNumber) || durationNumber < 15)
    ) {
      toast.error("Duração mínima de 15 minutos.");
      return;
    }

    if (
      addressVisibility !== "neighborhood_only" &&
      fullAddress.trim().length < 5
    ) {
      toast.error("Informe o endereço completo (mínimo 5 caracteres).");
      return;
    }

    const isDecideOnSpot = decideOnSpot || selectedGames.length === 0;

    startTransition(async () => {
      const result = await createTableAction({
        title,
        description: description.trim() || undefined,
        scheduledAt: parsedDate.toISOString(),
        estimatedDurationMinutes: durationNumber,
        maxPlayers: Math.trunc(playersNumber),
        difficulty,
        category,
        decideOnSpot: isDecideOnSpot,
        neighborhood,
        addressVisibility,
        fullAddress:
          addressVisibility === "neighborhood_only" ? null : fullAddress,
        gameIds: isDecideOnSpot ? [] : selectedGames.map((g) => g.id),
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Mesa publicada!");
      router.push(`/mesas/${result.data.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 1. Tipo e Jogos */}
      <Card className="overflow-visible">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Dice5 className="size-4 text-primary" />
            Tipo e Jogos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Tipo da mesa *</Label>
            <div
              role="radiogroup"
              aria-label="Tipo da mesa"
              className="grid grid-cols-3 gap-2"
            >
              {TABLE_CATEGORY_OPTIONS.map((option) => {
                const selected = category === option.value;
                const Icon = option.value === "rpg" ? Swords : Dice5;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isPending}
                    onClick={() => setCategory(option.value)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                      selected
                        ? "border-primary bg-primary/15 text-primary ring-1 ring-primary/40"
                        : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Opcional: selecione um jogo/RPG ou deixe em aberto para o grupo
                decidir na hora.
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={decideOnSpot}
                disabled={isPending}
                onClick={handleToggleDecideOnSpot}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                  decideOnSpot
                    ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30"
                    : "border-border bg-muted/30 text-foreground hover:border-primary/40 hover:bg-muted/50"
                )}
              >
                <Sparkles
                  className={cn(
                    "size-3.5",
                    decideOnSpot ? "text-amber-400" : "text-muted-foreground"
                  )}
                />
                Decidir jogo na hora (deixar em aberto)
                {decideOnSpot && (
                  <CheckCircle2 className="size-3.5 text-amber-400" />
                )}
              </button>
            </div>

            <GameSearchCombobox
              onSelect={handleAddGame}
              selectedGameIds={selectedGames.map((g) => g.id)}
              placeholder="Buscar jogo ou RPG..."
              disabled={isPending}
            />

            {selectedGames.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedGames.map((game) => (
                  <div
                    key={game.id}
                    className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 py-1 pr-2 pl-1.5"
                  >
                    <div className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-muted/60 p-0.5">
                      {game.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.cover_url}
                          alt={game.title}
                          className="size-full object-contain"
                        />
                      ) : (
                        <Dice5 className="size-3.5 text-muted-foreground" />
                      )}
                    </div>
                    <span className="max-w-44 truncate text-xs font-medium text-foreground">
                      {game.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveGame(game.id)}
                      disabled={isPending}
                      aria-label={`Remover ${game.title}`}
                      className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Detalhes da Mesa */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="size-4 text-primary" />
            Detalhes da Mesa
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="table-title">Título *</Label>
            <Input
              id="table-title"
              required
              minLength={3}
              maxLength={120}
              placeholder="Ex.: Sexta de Board Game no Parque 10"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="table-scheduled-at">Data e hora *</Label>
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
              <Label htmlFor="table-duration">Duração (min)</Label>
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
              <Label htmlFor="table-max-players">Vagas (2–30) *</Label>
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
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Complexidade *</Label>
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
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(val: string | null) => {
                      if (
                        val === "light" ||
                        val === "medium" ||
                        val === "heavy"
                      ) {
                        return DIFFICULTY_LABELS[val];
                      }
                      return "Selecione";
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="table-description">Observações (opcional)</Label>
              <Textarea
                id="table-description"
                rows={2}
                maxLength={2000}
                placeholder="Iniciantes bem-vindos, regras na hora..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Local */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <MapPin className="size-4 text-primary" />
            Local em Manaus
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Bairro *</Label>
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
                {MANAUS_ZONES_AND_NEIGHBORHOODS.map((group) => (
                  <SelectGroup key={group.zone}>
                    <SelectLabel className="text-xs font-semibold text-primary">
                      {group.zone}
                    </SelectLabel>
                    {group.neighborhoods.map((bairro) => (
                      <SelectItem key={bairro} value={bairro}>
                        {bairro}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
                <SelectGroup>
                  <SelectLabel className="text-xs font-semibold text-primary">
                    Outros
                  </SelectLabel>
                  <SelectItem value="Outros">Outros</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Privacidade do endereço *</Label>
            <div
              role="radiogroup"
              aria-label="Privacidade do endereço"
              className="grid gap-2 sm:grid-cols-3"
            >
              {COMPACT_VISIBILITY_OPTIONS.map((option) => {
                const isSelected = addressVisibility === option.value;
                const Icon =
                  option.value === "approved"
                    ? Lock
                    : option.value === "neighborhood_only"
                      ? EyeOff
                      : Globe;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isPending}
                    onClick={() => setAddressVisibility(option.value)}
                    className={cn(
                      "flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all",
                      isSelected
                        ? "border-primary bg-primary/15 text-foreground ring-1 ring-primary/40"
                        : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        isSelected ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground sm:text-sm">
                        {option.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {option.hint}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {addressVisibility !== "neighborhood_only" && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="table-full-address">
                  {addressVisibility === "public"
                    ? "Endereço público *"
                    : "Endereço privado *"}
                </Label>

                {savedAddress ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={isPending}
                    onClick={handleUseSavedAddress}
                    className="gap-1.5 border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
                  >
                    <Home className="size-3" />
                    Usar endereço salvo
                  </Button>
                ) : (
                  <Link
                    href="/meu-perfil"
                    className="text-xs text-muted-foreground hover:text-primary hover:underline"
                  >
                    Salvar endereço no perfil
                  </Link>
                )}
              </div>

              <Input
                id="table-full-address"
                required
                minLength={5}
                maxLength={300}
                placeholder={
                  addressVisibility === "public"
                    ? "Ex.: Av. Djalma Batista, 1661 — Luderia"
                    : "Ex.: Rua Acre, 120, Bloco B, Apto 302"
                }
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                disabled={isPending}
              />
            </div>
          )}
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
