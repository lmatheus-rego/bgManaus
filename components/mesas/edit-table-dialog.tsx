"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  Pencil,
  Sparkles,
  Swords,
  X,
} from "lucide-react";
import { updateTableAction } from "@/actions/mesas";
import {
  DIFFICULTY_OPTIONS,
  isTableDateTbd,
  isTableLocationTbd,
  isValidManausNeighborhood,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  normalizeNeighborhood,
  TABLE_CATEGORY_OPTIONS,
  TABLE_LOCATION_TBD,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type {
  AddressVisibility,
  Game,
  GameTableSafe,
  TableCategory,
  TableDifficulty,
} from "@/types/database";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

interface EditTableDialogProps {
  table: GameTableSafe;
  initialGames: Game[];
  initialFullAddress: string | null;
  defaultProfileAddress: string | null;
  minPlayersAllowed: number;
}

const COMPACT_VISIBILITY_OPTIONS: Array<{
  value: AddressVisibility;
  label: string;
}> = [
  { value: "approved", label: "Só aprovados" },
  { value: "neighborhood_only", label: "Apenas bairro" },
  { value: "public", label: "Endereço público" },
];

function toManausDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Manaus",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);

    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
  } catch {
    return "";
  }
}

export function EditTableDialog({
  table,
  initialGames,
  initialFullAddress,
  defaultProfileAddress,
  minPlayersAllowed,
}: EditTableDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const initialIsLocTbd = isTableLocationTbd(table.neighborhood);
  const normalizedInitialBairro = normalizeNeighborhood(table.neighborhood);
  const safeInitialBairro =
    !initialIsLocTbd && isValidManausNeighborhood(normalizedInitialBairro)
      ? normalizedInitialBairro
      : "Adrianópolis";

  const [category, setCategory] = useState<TableCategory>(
    table.category ?? "boardgame"
  );
  const [decideOnSpot, setDecideOnSpot] = useState(
    Boolean(table.decide_on_spot) || initialGames.length === 0
  );
  const [selectedGames, setSelectedGames] = useState<Game[]>(initialGames);
  const [title, setTitle] = useState(table.title);
  const [description, setDescription] = useState(table.description ?? "");
  const [dateTbd, setDateTbd] = useState(isTableDateTbd(table));
  const [scheduledAt, setScheduledAt] = useState(
    isTableDateTbd(table) ? "" : toManausDateTimeLocal(table.scheduled_at)
  );
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] = useState(
    table.estimated_duration_minutes
      ? String(table.estimated_duration_minutes)
      : ""
  );
  const [maxPlayers, setMaxPlayers] = useState(String(table.max_players));
  const [difficulty, setDifficulty] = useState<TableDifficulty>(
    table.difficulty
  );
  const [locationTbd, setLocationTbd] = useState(initialIsLocTbd);
  const [neighborhood, setNeighborhood] = useState(safeInitialBairro);
  const [addressVisibility, setAddressVisibility] =
    useState<AddressVisibility>(table.address_visibility ?? "approved");
  const [fullAddress, setFullAddress] = useState(
    initialFullAddress ?? table.public_address ?? ""
  );

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const locTbd = isTableLocationTbd(table.neighborhood);
      const normBairro = normalizeNeighborhood(table.neighborhood);
      setCategory(table.category ?? "boardgame");
      setDecideOnSpot(
        Boolean(table.decide_on_spot) || initialGames.length === 0
      );
      setSelectedGames(initialGames);
      setTitle(table.title);
      setDescription(table.description ?? "");
      setDateTbd(isTableDateTbd(table));
      setScheduledAt(
        isTableDateTbd(table) ? "" : toManausDateTimeLocal(table.scheduled_at)
      );
      setEstimatedDurationMinutes(
        table.estimated_duration_minutes
          ? String(table.estimated_duration_minutes)
          : ""
      );
      setMaxPlayers(String(table.max_players));
      setDifficulty(table.difficulty);
      setLocationTbd(locTbd);
      setNeighborhood(
        !locTbd && isValidManausNeighborhood(normBairro)
          ? normBairro
          : "Adrianópolis"
      );
      setAddressVisibility(table.address_visibility ?? "approved");
      setFullAddress(initialFullAddress ?? table.public_address ?? "");
    }
    setOpen(nextOpen);
  }

  function handleAddGame(game: Game) {
    setDecideOnSpot(false);
    setSelectedGames((prev) =>
      prev.some((item) => item.id === game.id) ? prev : [...prev, game]
    );
  }

  function handleRemoveGame(gameId: string) {
    setSelectedGames((prev) => prev.filter((item) => item.id !== gameId));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    let scheduledIso: string | null = null;
    if (!dateTbd) {
      if (!scheduledAt) {
        toast.error("Informe a data e horário ou marque 'Data a definir'.");
        return;
      }
      const parsedDate = new Date(scheduledAt);
      if (Number.isNaN(parsedDate.getTime())) {
        toast.error("Data e horário inválidos.");
        return;
      }
      scheduledIso = parsedDate.toISOString();
    }

    const playersNum = Number(maxPlayers);
    if (
      Number.isNaN(playersNum) ||
      playersNum < Math.max(2, minPlayersAllowed) ||
      playersNum > 30
    ) {
      toast.error(
        `O total de vagas deve estar entre ${Math.max(2, minPlayersAllowed)} e 30.`
      );
      return;
    }

    const durationNum = estimatedDurationMinutes.trim()
      ? Number(estimatedDurationMinutes)
      : null;
    if (
      durationNum !== null &&
      (Number.isNaN(durationNum) || durationNum < 15 || durationNum > 1440)
    ) {
      toast.error("A duração estimada deve ser entre 15 e 1440 minutos.");
      return;
    }

    if (
      !locationTbd &&
      addressVisibility !== "neighborhood_only" &&
      fullAddress.trim().length < 5
    ) {
      toast.error(
        "Informe o endereço completo (mínimo 5 caracteres) ou deixe em aberto."
      );
      return;
    }

    const isDecide = decideOnSpot || selectedGames.length === 0;

    startTransition(async () => {
      const result = await updateTableAction({
        tableId: table.id,
        title,
        description: description.trim() || undefined,
        scheduledAt: scheduledIso,
        dateTbd,
        estimatedDurationMinutes: durationNum,
        maxPlayers: Math.trunc(playersNum),
        difficulty,
        category,
        decideOnSpot: isDecide,
        locationTbd,
        neighborhood: locationTbd ? TABLE_LOCATION_TBD : neighborhood,
        addressVisibility: locationTbd
          ? "neighborhood_only"
          : addressVisibility,
        fullAddress:
          locationTbd || addressVisibility === "neighborhood_only"
            ? null
            : fullAddress,
        gameIds: isDecide ? [] : selectedGames.map((g) => g.id),
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Dados da mesa atualizados!");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="xs"
        onClick={() => handleOpenChange(true)}
        className="gap-1.5"
      >
        <Pencil className="size-3.5 text-primary" />
        Editar Mesa
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="size-4 text-primary" />
              Editar Dados da Mesa
            </DialogTitle>
            <DialogDescription>
              Atualize jogos, data/horário, vagas ou local da sua mesa.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Tipo & Jogos */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="grid grid-cols-3 gap-1.5">
                {TABLE_CATEGORY_OPTIONS.map((opt) => {
                  const selected = category === opt.value;
                  const Icon = opt.value === "rpg" ? Swords : Dice5;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isPending}
                      onClick={() => setCategory(opt.value)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-all",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="size-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold">
                  Jogos / RPG da mesa
                </Label>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    setDecideOnSpot((prev) => {
                      const next = !prev;
                      if (next) setSelectedGames([]);
                      return next;
                    })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all",
                    decideOnSpot
                      ? "border-amber-500 bg-amber-500 text-stone-950"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  )}
                >
                  <Sparkles className="size-3.5" />
                  A decidir na hora
                  {decideOnSpot && <CheckCircle2 className="size-3.5" />}
                </button>
              </div>

              {!decideOnSpot && (
                <div className="space-y-2">
                  <GameSearchCombobox
                    onSelect={handleAddGame}
                    disabled={isPending}
                    placeholder="Buscar jogo ou RPG para adicionar..."
                    selectedGameIds={selectedGames.map((g) => g.id)}
                  />

                  {selectedGames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedGames.map((g) => (
                        <span
                          key={g.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card py-1 pr-1.5 pl-2 text-xs font-medium"
                        >
                          <span className="max-w-44 truncate">{g.title}</span>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRemoveGame(g.id)}
                            aria-label={`Remover ${g.title}`}
                            className="rounded p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                          >
                            <X className="size-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Título & Data */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-table-title">Título da mesa *</Label>
                <Input
                  id="edit-table-title"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isPending}
                />
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label
                    htmlFor="edit-table-date"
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
                    onClick={() =>
                      setDateTbd((prev) => {
                        const next = !prev;
                        if (next) setScheduledAt("");
                        return next;
                      })
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all",
                      dateTbd
                        ? "border-amber-500 bg-amber-500 text-stone-950"
                        : "border-border bg-card text-foreground"
                    )}
                  >
                    Data a definir
                    {dateTbd && <CheckCircle2 className="size-3.5" />}
                  </button>
                </div>

                {!dateTbd && (
                  <div className="grid gap-2.5 sm:grid-cols-[1fr_130px]">
                    <Input
                      id="edit-table-date"
                      type="datetime-local"
                      required={!dateTbd}
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      disabled={isPending}
                    />
                    <Input
                      type="number"
                      min={15}
                      max={1440}
                      step={5}
                      placeholder="Duração (min)"
                      value={estimatedDurationMinutes}
                      onChange={(e) =>
                        setEstimatedDurationMinutes(e.target.value)
                      }
                      disabled={isPending}
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-table-max-players">
                    Vagas totais (mín. {Math.max(2, minPlayersAllowed)}) *
                  </Label>
                  <Input
                    id="edit-table-max-players"
                    type="number"
                    required
                    min={Math.max(2, minPlayersAllowed)}
                    max={30}
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(e.target.value)}
                    disabled={isPending}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Complexidade *</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DIFFICULTY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isPending}
                        onClick={() => setDifficulty(opt.value)}
                        className={cn(
                          "rounded-lg border px-2 py-2 text-xs font-semibold transition-all",
                          difficulty === opt.value
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-table-description">Observações</Label>
                <Textarea
                  id="edit-table-description"
                  rows={2}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>

            {/* Local / Endereço */}
            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5 text-xs font-semibold">
                  <MapPin className="size-3.5 text-primary" />
                  Local em Manaus
                </Label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={locationTbd}
                  disabled={isPending}
                  onClick={() =>
                    setLocationTbd((prev) => {
                      const next = !prev;
                      if (next) setFullAddress("");
                      return next;
                    })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all",
                    locationTbd
                      ? "border-amber-500 bg-amber-500 text-stone-950"
                      : "border-border bg-card text-foreground"
                  )}
                >
                  Endereço a definir
                  {locationTbd && <CheckCircle2 className="size-3.5" />}
                </button>
              </div>

              {!locationTbd && (
                <div className="space-y-3">
                  <Select
                    value={neighborhood}
                    onValueChange={(val) => {
                      if (val) setNeighborhood(val);
                    }}
                    disabled={isPending}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {(val: string | null) => val || "Selecione o bairro"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {MANAUS_ZONES_AND_NEIGHBORHOODS.map((group) => (
                        <SelectGroup key={group.zone}>
                          <SelectLabel>{group.zone}</SelectLabel>
                          {group.neighborhoods.map((b) => (
                            <SelectItem key={b} value={b}>
                              {b}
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

                  <div className="grid grid-cols-3 gap-1.5">
                    {COMPACT_VISIBILITY_OPTIONS.map((opt) => {
                      const Icon =
                        opt.value === "approved"
                          ? Lock
                          : opt.value === "neighborhood_only"
                            ? EyeOff
                            : Globe;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={isPending}
                          onClick={() => setAddressVisibility(opt.value)}
                          className={cn(
                            "flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold transition-all",
                            addressVisibility === opt.value
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border bg-card text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon className="size-3.5" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {addressVisibility !== "neighborhood_only" && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="edit-table-address">
                          {addressVisibility === "public"
                            ? "Endereço público *"
                            : "Endereço privado *"}
                        </Label>
                        {defaultProfileAddress && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => {
                              setFullAddress(defaultProfileAddress);
                              toast.success("Endereço salvo preenchido.");
                            }}
                            className="gap-1"
                          >
                            <Home className="size-3" />
                            Usar salvo
                          </Button>
                        )}
                      </div>
                      <Input
                        id="edit-table-address"
                        required
                        minLength={5}
                        maxLength={300}
                        value={fullAddress}
                        onChange={(e) => setFullAddress(e.target.value)}
                        disabled={isPending}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending} className="gap-1.5">
                {isPending && <Loader2 className="size-4 animate-spin" />}
                Salvar Alterações
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
