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
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { createTableAction } from "@/actions/mesas";
import {
  ADDRESS_VISIBILITY_OPTIONS,
  DIFFICULTY_LABELS,
  DIFFICULTY_OPTIONS,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  isValidManausNeighborhood,
  normalizeNeighborhood,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { AddressVisibility, Game, TableDifficulty } from "@/types/database";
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

  function handleUseSavedAddress() {
    if (!savedAddress) return;
    setFullAddress(savedAddress);
    toast.success("Endereço salvo preenchido no formulário.");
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

    if (
      addressVisibility !== "neighborhood_only" &&
      fullAddress.trim().length < 5
    ) {
      toast.error(
        "Informe o endereço completo da mesa (mínimo 5 caracteres)."
      );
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
        addressVisibility,
        fullAddress:
          addressVisibility === "neighborhood_only" ? null : fullAddress,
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
            Escolha o bairro de Manaus e defina quem poderá ver o endereço exato
            da partida.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label>Bairro em Manaus *</Label>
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
              className="grid gap-2.5 sm:grid-cols-3"
            >
              {ADDRESS_VISIBILITY_OPTIONS.map((option) => {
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
                      "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all",
                      isSelected
                        ? "border-primary bg-primary/15 text-foreground ring-1 ring-primary/40"
                        : "border-border bg-muted/20 text-muted-foreground hover:border-border/90 hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className={cn(
                          "inline-flex size-7 items-center justify-center rounded-lg border",
                          isSelected
                            ? "border-primary/40 bg-primary/20 text-primary"
                            : "border-border bg-card text-muted-foreground"
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="size-4 text-primary" />
                      )}
                    </div>
                    <span className="text-sm leading-snug font-semibold text-foreground">
                      {option.label}
                    </span>
                    <span className="text-xs leading-relaxed text-muted-foreground">
                      {option.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {addressVisibility === "neighborhood_only" ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground">
              <EyeOff className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="leading-relaxed">
                Somente o bairro{" "}
                <strong className="text-foreground">{neighborhood}</strong> será
                exibido na mesa. O endereço completo não é obrigatório — você
                poderá combinar o ponto de encontro diretamente no chat com os
                jogadores confirmados.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="table-full-address"
                  className="flex items-center gap-1.5"
                >
                  {addressVisibility === "public" ? (
                    <Globe className="size-3.5 text-emerald-400" />
                  ) : (
                    <Lock className="size-3.5 text-primary" />
                  )}
                  {addressVisibility === "public"
                    ? "Endereço público do local *"
                    : "Endereço exato privado *"}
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
                    Usar endereço salvo do meu perfil
                  </Button>
                ) : (
                  <Link
                    href="/meu-perfil"
                    className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                  >
                    Cadastrar endereço salvo em Meu Perfil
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
                    ? "Ex.: Luderia Amazônia, Av. Djalma Batista, 1661, Loja 4"
                    : "Ex.: Rua Acre, 120, Condomínio Rio Negro, Bloco B, Apto 302"
                }
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                disabled={isPending}
              />

              {addressVisibility === "approved" ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-400" />
                  <p>
                    <strong>Visível apenas para você e jogadores aprovados.</strong>{" "}
                    Visitantes e solicitantes pendentes veem somente o bairro{" "}
                    <strong>{neighborhood}</strong> até você aprovar a entrada
                    na mesa.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <Globe className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                  <p>
                    <strong>Endereço visível publicamente.</strong> Qualquer
                    visitante da mesa e do mapa comunitário verá este local —
                    recomendado para luderias, cafés, shoppings e praças.
                  </p>
                </div>
              )}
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
