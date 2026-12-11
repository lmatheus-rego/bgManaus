"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import {
  Clock,
  Dice5,
  Loader2,
  PlusCircle,
  Scale,
  Search,
  Users,
} from "lucide-react";
import {
  createManualGameAction,
  ensureGameInCatalogAction,
} from "@/actions/games";
import {
  MECHANICS_OPTIONS,
  VERSATILE_PREFERENCE,
} from "@/lib/constants/manaus";
import type { Game } from "@/types/database";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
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

interface GameSearchComboboxProps {
  onSelect: (game: Game) => void;
  placeholder?: string;
  selectedGameIds?: string[];
  disabled?: boolean;
  className?: string;
}

interface DropdownCoords {
  top: number;
  left: number;
  width: number;
}

export function GameSearchCombobox({
  onSelect,
  placeholder = "Buscar board game ou RPG (ex.: Catan, D&D, Tormenta20)...",
  selectedGameIds = [],
  disabled = false,
  className,
}: GameSearchComboboxProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Game[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<DropdownCoords | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Estado do modal manual
  const [manualTitle, setManualTitle] = useState("");
  const [manualOriginal, setManualOriginal] = useState("");
  const [manualCover, setManualCover] = useState("");
  const [manualMinPlayers, setManualMinPlayers] = useState("2");
  const [manualMaxPlayers, setManualMaxPlayers] = useState("4");
  const [manualPlaytime, setManualPlaytime] = useState("60");
  const [manualWeight, setManualWeight] = useState("2.5");
  const [manualMechanics, setManualMechanics] = useState<string[]>([]);
  const [isSavingManual, startSavingManual] = useTransition();

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateDropdownPosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updateDropdownPosition();

    window.addEventListener("scroll", updateDropdownPosition, true);
    window.addEventListener("resize", updateDropdownPosition);
    return () => {
      window.removeEventListener("scroll", updateDropdownPosition, true);
      window.removeEventListener("resize", updateDropdownPosition);
    };
  }, [isOpen, updateDropdownPosition]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const insideContainer = containerRef.current?.contains(target) ?? false;
      const insideDropdown = dropdownRef.current?.contains(target) ?? false;
      if (!insideContainer && !insideDropdown) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const trimmed = query.trim();
    const controller = new AbortController();
    const delay = trimmed.length === 0 ? 40 : 260;

    const timer = setTimeout(async () => {
      setIsLoading(true);
      setHasError(false);
      try {
        const res = await fetch(
          `/api/games/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("Falha ao buscar jogos");
        const json = (await res.json()) as { games?: Game[] };
        const incoming = json.games ?? [];
        const seen = new Set<string>();
        const unique = incoming.filter((g) => {
          const key = g.title
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/\([^)]*\)/g, "")
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setResults(unique);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setHasError(true);
          setResults([]);
        }
      } finally {
        setIsLoading(false);
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  async function handleSelectGame(game: Game) {
    if (game.id.startsWith("pending:")) {
      setResolvingId(game.id);
      try {
        const res = await ensureGameInCatalogAction({
          external_id:
            game.external_id ?? game.id.replace(/^pending:/, ""),
          source: game.source,
          title: game.title,
          original_title: game.original_title,
          cover_url: game.cover_url,
          weight: game.weight,
          playtime_minutes: game.playtime_minutes,
          min_players: game.min_players,
          max_players: game.max_players,
          mechanics: game.mechanics,
        });

        if (!res.success) {
          toast.error(res.error);
          return;
        }

        onSelect(res.data);
        setQuery("");
        setIsOpen(false);
      } finally {
        setResolvingId(null);
      }
      return;
    }

    onSelect(game);
    setQuery("");
    setIsOpen(false);
  }

  function openManualModal() {
    setManualTitle(query.trim());
    setIsOpen(false);
    setManualOpen(true);
  }

  function toggleMechanic(mech: string) {
    setManualMechanics((prev) =>
      prev.includes(mech) ? prev.filter((m) => m !== mech) : [...prev, mech]
    );
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    startSavingManual(async () => {
      const weightNum = manualWeight ? Number(manualWeight) : null;
      const playtimeNum = manualPlaytime ? Number(manualPlaytime) : null;
      const minNum = manualMinPlayers ? Number(manualMinPlayers) : null;
      const maxNum = manualMaxPlayers ? Number(manualMaxPlayers) : null;

      const result = await createManualGameAction({
        title: manualTitle,
        originalTitle: manualOriginal || undefined,
        coverUrl: manualCover || undefined,
        weight: weightNum && !Number.isNaN(weightNum) ? weightNum : null,
        playtimeMinutes:
          playtimeNum && !Number.isNaN(playtimeNum) ? playtimeNum : null,
        minPlayers: minNum && !Number.isNaN(minNum) ? minNum : null,
        maxPlayers: maxNum && !Number.isNaN(maxNum) ? maxNum : null,
        mechanics: manualMechanics,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(`"${result.data.title}" cadastrado!`);
      onSelect(result.data);
      setManualOpen(false);
      setQuery("");
      setManualTitle("");
      setManualOriginal("");
      setManualCover("");
      setManualMechanics([]);
    });
  }

  const dropdownContent =
    isOpen && mounted && coords
      ? createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[100] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
          >
            <div className="border-b border-border/70 bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
              {query.trim().length < 2
                ? "Sugestões populares (Board Games & RPG)"
                : `Resultados para "${query.trim()}"`}
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {isLoading && results.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Buscando jogos...
                </div>
              ) : hasError ? (
                <div className="py-5 text-center text-sm text-muted-foreground">
                  Erro temporário na busca. Cadastre manualmente abaixo.
                </div>
              ) : results.length > 0 ? (
                <ul className="space-y-1">
                  {results.map((game) => {
                    const alreadySelected = selectedGameIds.includes(game.id);
                    const isResolvingThis = resolvingId === game.id;
                    return (
                      <li key={game.id}>
                        <button
                          type="button"
                          disabled={alreadySelected || Boolean(resolvingId)}
                          onClick={() => void handleSelectGame(game)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors",
                            alreadySelected
                              ? "cursor-not-allowed opacity-50"
                              : "hover:bg-muted"
                          )}
                        >
                          <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/60 p-0.5">
                            {isResolvingThis ? (
                              <Loader2 className="size-4 animate-spin text-primary" />
                            ) : game.cover_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={game.cover_url}
                                alt={game.title}
                                className="size-full object-contain"
                              />
                            ) : (
                              <Dice5 className="size-5 text-primary/75" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {game.title}
                              </p>
                              {alreadySelected && (
                                <Badge variant="secondary" className="text-[10px]">
                                  Selecionado
                                </Badge>
                              )}
                            </div>
                            {game.original_title &&
                              game.original_title !== game.title && (
                                <p className="truncate text-xs text-muted-foreground">
                                  {game.original_title}
                                </p>
                              )}
                            <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                              {(game.min_players || game.max_players) && (
                                <span className="inline-flex items-center gap-1">
                                  <Users className="size-3 text-primary" />
                                  {game.min_players ?? "?"}–
                                  {game.max_players ?? "?"} jog.
                                </span>
                              )}
                              {game.playtime_minutes && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="size-3 text-amber-600 dark:text-amber-400" />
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
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="py-5 text-center text-sm text-muted-foreground">
                  Nenhum título encontrado para &ldquo;{query.trim()}&rdquo;.
                </div>
              )}
            </div>

            <div className="border-t border-border bg-muted/50 p-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-primary hover:text-primary"
                onClick={openManualModal}
              >
                <PlusCircle className="size-4" />
                Não encontrou? Cadastrar jogo ou RPG manualmente
              </Button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          value={query}
          disabled={disabled}
          onFocus={() => {
            updateDropdownPosition();
            setIsOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            updateDropdownPosition();
            setIsOpen(true);
          }}
          placeholder={placeholder}
          className="pl-9 pr-9"
        />
        {(isLoading || resolvingId) && (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" />
        )}
      </div>

      {dropdownContent}

      {/* Modal de Cadastro Manual */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Cadastrar jogo ou RPG</DialogTitle>
            <DialogDescription>
              Adicione ao catálogo para usar em mesas, bazar e ludoteca.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-title">Nome (PT-BR) *</Label>
              <Input
                id="manual-title"
                required
                placeholder="Ex.: Tormenta20 ou Descobrindo a Amazônia"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                disabled={isSavingManual}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="manual-original">Nome original (opcional)</Label>
                <Input
                  id="manual-original"
                  placeholder="Opcional"
                  value={manualOriginal}
                  onChange={(e) => setManualOriginal(e.target.value)}
                  disabled={isSavingManual}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-cover">URL da capa (opcional)</Label>
                <Input
                  id="manual-cover"
                  type="url"
                  placeholder="https://..."
                  value={manualCover}
                  onChange={(e) => setManualCover(e.target.value)}
                  disabled={isSavingManual}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="manual-min">Mín. jog.</Label>
                <Input
                  id="manual-min"
                  type="number"
                  min={1}
                  max={99}
                  value={manualMinPlayers}
                  onChange={(e) => setManualMinPlayers(e.target.value)}
                  disabled={isSavingManual}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-max">Máx. jog.</Label>
                <Input
                  id="manual-max"
                  type="number"
                  min={1}
                  max={99}
                  value={manualMaxPlayers}
                  onChange={(e) => setManualMaxPlayers(e.target.value)}
                  disabled={isSavingManual}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-time">Duração (min)</Label>
                <Input
                  id="manual-time"
                  type="number"
                  min={5}
                  max={1440}
                  value={manualPlaytime}
                  onChange={(e) => setManualPlaytime(e.target.value)}
                  disabled={isSavingManual}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="manual-weight">Peso (1–5)</Label>
                <Input
                  id="manual-weight"
                  type="number"
                  step="0.1"
                  min={1}
                  max={5}
                  value={manualWeight}
                  onChange={(e) => setManualWeight(e.target.value)}
                  disabled={isSavingManual}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Mecânicas / Estilo</Label>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border p-2">
                {MECHANICS_OPTIONS.filter(
                  (mech) => mech !== VERSATILE_PREFERENCE
                ).map((mech) => {
                  const selected = manualMechanics.includes(mech);
                  return (
                    <button
                      key={mech}
                      type="button"
                      onClick={() => toggleMechanic(mech)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {mech}
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setManualOpen(false)}
                disabled={isSavingManual}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSavingManual}>
                {isSavingManual && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Salvar e Selecionar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
