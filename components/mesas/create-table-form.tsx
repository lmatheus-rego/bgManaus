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
  DIFFICULTY_OPTIONS,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  TABLE_CATEGORY_OPTIONS,
  TABLE_LOCATION_TBD,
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
    label: "Só aprovados",
    hint: "Liberado após aceitar vaga",
  },
  {
    value: "neighborhood_only",
    label: "Apenas o bairro",
    hint: "Combina local no chat",
  },
  {
    value: "public",
    label: "Endereço público",
    hint: "Luderias e locais abertos",
  },
];

const QUICK_PLAYER_PRESETS = ["2", "3", "4", "5", "6", "8"] as const;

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
  const [dateTbd, setDateTbd] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] =
    useState("120");
  const [maxPlayers, setMaxPlayers] = useState("4");
  const [difficulty, setDifficulty] = useState<TableDifficulty>("medium");
  const [neighborhood, setNeighborhood] = useState(initialNeighborhood);
  const [locationTbd, setLocationTbd] = useState(false);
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

  function handleToggleDateTbd() {
    setDateTbd((prev) => {
      const next = !prev;
      if (next) {
        setScheduledAt("");
      }
      return next;
    });
  }

  function handleToggleLocationTbd() {
    setLocationTbd((prev) => {
      const next = !prev;
      if (next) {
        setFullAddress("");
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

    let scheduledIso: string | null = null;
    if (!dateTbd) {
      if (!scheduledAt) {
        toast.error(
          "Informe a data e horário ou marque 'Data a definir (combinar no chat)'."
        );
        return;
      }

      const parsedDate = new Date(scheduledAt);
      if (Number.isNaN(parsedDate.getTime())) {
        toast.error("Data e horário inválidos.");
        return;
      }
      scheduledIso = parsedDate.toISOString();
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
      !locationTbd &&
      addressVisibility !== "neighborhood_only" &&
      fullAddress.trim().length < 5
    ) {
      toast.error(
        "Informe o endereço completo (mínimo 5 caracteres) ou deixe o endereço em aberto."
      );
      return;
    }

    const isDecideOnSpot = decideOnSpot || selectedGames.length === 0;

    startTransition(async () => {
      const result = await createTableAction({
        title,
        description: description.trim() || undefined,
        scheduledAt: scheduledIso,
        dateTbd,
        estimatedDurationMinutes: durationNumber,
        maxPlayers: Math.trunc(playersNumber),
        difficulty,
        category,
        decideOnSpot: isDecideOnSpot,
        locationTbd,
        neighborhood: locationTbd ? TABLE_LOCATION_TBD : neighborhood,
        addressVisibility: locationTbd
          ? "neighborhood_only"
          : addressVisibility,
        fullAddress:
          locationTbd || addressVisibility === "neighborhood_only"
            ? null
            : fullAddress,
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
      {/* Passo 1: O que vamos jogar? */}
      <Card className="overflow-visible border-border shadow-xs">
        <CardHeader className="border-b border-border/70 pb-3.5">
          <CardTitle className="flex items-center gap-2.5 text-base font-bold">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
              1
            </span>
            O que vamos jogar?
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <div className="grid grid-cols-3 gap-2">
            {TABLE_CATEGORY_OPTIONS.map((option) => {
              const selected = category === option.value;
              const Icon = option.value === "rpg" ? Swords : Dice5;
              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={isPending}
                  onClick={() => setCategory(option.value)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm",
                    selected
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border bg-muted/25 text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{option.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs text-muted-foreground">
                Escolha o jogo/sistema (ou deixe em aberto)
              </Label>
              <button
                type="button"
                role="switch"
                aria-checked={decideOnSpot}
                disabled={isPending}
                onClick={handleToggleDecideOnSpot}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
                  decideOnSpot
                    ? "border-amber-500 bg-amber-500 text-stone-950 shadow-xs"
                    : "border-border bg-muted/40 text-foreground hover:border-primary/40"
                )}
              >
                <Sparkles className="size-3.5" />
                Decidir jogo na hora
                {decideOnSpot && <CheckCircle2 className="size-3.5" />}
              </button>
            </div>

            {!decideOnSpot && (
              <GameSearchCombobox
                onSelect={handleAddGame}
                selectedGameIds={selectedGames.map((g) => g.id)}
                placeholder="Buscar jogo de tabuleiro ou RPG..."
                disabled={isPending}
              />
            )}

            {selectedGames.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {selectedGames.map((game) => (
                  <div
                    key={game.id}
                    className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 py-1.5 pr-2.5 pl-1.5"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                      {game.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.cover_url}
                          alt={game.title}
                          className="size-full object-contain"
                        />
                      ) : (
                        <Dice5 className="size-4 text-muted-foreground" />
                      )}
                    </div>
                    <span className="max-w-44 truncate text-xs font-semibold text-foreground">
                      {game.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveGame(game.id)}
                      disabled={isPending}
                      aria-label={`Remover ${game.title}`}
                      className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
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

      {/* Passo 2: Quando e quantas vagas? */}
      <Card className="border-border shadow-xs">
        <CardHeader className="border-b border-border/70 pb-3.5">
          <CardTitle className="flex items-center gap-2.5 text-base font-bold">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
              2
            </span>
            Quando e quantas vagas?
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <div className="space-y-1.5">
            <Label htmlFor="table-title">Título da mesa *</Label>
            <Input
              id="table-title"
              required
              minLength={3}
              maxLength={120}
              placeholder="Ex.: Mesa de Catan no Parque 10 ou RPG One-Shot"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
            />
          </div>

          {/* Data / Hora ou Data a Definir */}
          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label
                htmlFor="table-scheduled-at"
                className="flex items-center gap-1.5 text-xs font-semibold"
              >
                <CalendarClock className="size-3.5 text-primary" />
                Data e horário
              </Label>

              <button
                type="button"
                role="switch"
                aria-checked={dateTbd}
                disabled={isPending}
                onClick={handleToggleDateTbd}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
                  dateTbd
                    ? "border-amber-500 bg-amber-500 text-stone-950 shadow-xs"
                    : "border-border bg-card text-foreground hover:border-primary/40"
                )}
              >
                <CalendarClock className="size-3.5" />
                Data a definir
                {dateTbd && <CheckCircle2 className="size-3.5" />}
              </button>
            </div>

            {dateTbd ? (
              <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200">
                Data a definir: o grupo combina o melhor dia e horário no chat
                da mesa.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <Input
                  id="table-scheduled-at"
                  type="datetime-local"
                  required={!dateTbd}
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  disabled={isPending}
                />
                <div className="relative">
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
                    className="pr-11"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                    min
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Vagas + Complexidade */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="table-max-players">
                Total de vagas (com você) *
              </Label>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_PLAYER_PRESETS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={isPending}
                    onClick={() => setMaxPlayers(num)}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-lg border text-xs font-bold transition-colors",
                      maxPlayers === num
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted"
                    )}
                  >
                    {num}
                  </button>
                ))}
                <div className="relative w-20">
                  <Users className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="table-max-players"
                    type="number"
                    required
                    min={2}
                    max={30}
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(e.target.value)}
                    disabled={isPending}
                    className="h-9 pl-7 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Complexidade *</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const selected = difficulty === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isPending}
                      onClick={() => setDifficulty(opt.value)}
                      className={cn(
                        "rounded-lg border px-2 py-2 text-center text-xs font-semibold transition-all",
                        selected
                          ? "border-amber-500 bg-amber-500 text-stone-950 shadow-xs"
                          : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="table-description">Observações (opcional)</Label>
            <Textarea
              id="table-description"
              rows={2}
              maxLength={2000}
              placeholder="Ex.: Iniciantes bem-vindos, explico as regras na hora..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>
        </CardContent>
      </Card>

      {/* Passo 3: Onde em Manaus? */}
      <Card className="border-border shadow-xs">
        <CardHeader className="border-b border-border/70 pb-3.5">
          <CardTitle className="flex items-center gap-2.5 text-base font-bold">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
              3
            </span>
            Onde em Manaus?
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <MapPin className="size-3.5 text-primary" />
                  Local / Endereço a definir (combinar no chat)
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Deixe o bairro e o endereço em aberto para combinar com os participantes.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={locationTbd}
                disabled={isPending}
                onClick={handleToggleLocationTbd}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
                  locationTbd
                    ? "border-amber-500 bg-amber-500 text-stone-950 shadow-xs"
                    : "border-border bg-card text-foreground hover:border-primary/40"
                )}
              >
                <MapPin className="size-3.5" />
                Endereço a definir
                {locationTbd && <CheckCircle2 className="size-3.5" />}
              </button>
            </div>

            {locationTbd && (
              <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200">
                O local e o bairro ficarão em aberto para o grupo combinar no chat da mesa.
              </p>
            )}
          </div>

          {!locationTbd && (
            <>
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
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link
          href="/mesas"
          className={cn(buttonVariants({ variant: "outline" }), "sm:w-32")}
        >
          Cancelar
        </Link>
        <Button type="submit" disabled={isPending} className="gap-2 sm:w-44">
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <MapPin className="size-4" />
          )}
          Publicar Mesa
        </Button>
      </div>
    </form>
  );
}
