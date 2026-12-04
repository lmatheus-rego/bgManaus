"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, Search, X } from "lucide-react";
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_OPTIONS,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  TABLE_CATEGORY_LABELS,
  TABLE_CATEGORY_OPTIONS,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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

interface MesasFiltersProps {
  initialCategory?: string;
  initialNeighborhood?: string;
  initialDifficulty?: string;
  initialQuery?: string;
  initialOpenOnly?: boolean;
}

export function MesasFilters({
  initialCategory = "all",
  initialNeighborhood = "all",
  initialDifficulty = "all",
  initialQuery = "",
  initialOpenOnly = false,
}: MesasFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory || "all");
  const [neighborhood, setNeighborhood] = useState(
    initialNeighborhood || "all"
  );
  const [difficulty, setDifficulty] = useState(initialDifficulty || "all");
  const [openOnly, setOpenOnly] = useState(initialOpenOnly);

  function pushParams(overrides: {
    tipo?: string;
    bairro?: string;
    dificuldade?: string;
    jogo?: string;
    vagas?: boolean;
  }) {
    const params = new URLSearchParams(searchParams.toString());

    const nextCategory = overrides.tipo ?? category;
    const nextNeighborhood = overrides.bairro ?? neighborhood;
    const nextDifficulty = overrides.dificuldade ?? difficulty;
    const nextQuery = overrides.jogo !== undefined ? overrides.jogo : query;
    const nextOpenOnly =
      overrides.vagas !== undefined ? overrides.vagas : openOnly;

    if (nextCategory && nextCategory !== "all") {
      params.set("tipo", nextCategory);
    } else {
      params.delete("tipo");
    }

    if (nextNeighborhood && nextNeighborhood !== "all") {
      params.set("bairro", nextNeighborhood);
    } else {
      params.delete("bairro");
    }

    if (nextDifficulty && nextDifficulty !== "all") {
      params.set("dificuldade", nextDifficulty);
    } else {
      params.delete("dificuldade");
    }

    if (nextQuery.trim()) {
      params.set("jogo", nextQuery.trim());
    } else {
      params.delete("jogo");
    }

    if (nextOpenOnly) {
      params.set("vagas", "abertas");
    } else {
      params.delete("vagas");
    }

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname);
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    pushParams({ jogo: query });
  }

  function handleClear() {
    setQuery("");
    setCategory("all");
    setNeighborhood("all");
    setDifficulty("all");
    setOpenOnly(false);
    startTransition(() => {
      router.push(pathname);
    });
  }

  const hasActiveFilters =
    category !== "all" ||
    neighborhood !== "all" ||
    difficulty !== "all" ||
    query.trim().length > 0 ||
    openOnly;

  return (
    <div className="rounded-xl border border-border bg-card p-3.5 shadow-xs">
      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar jogo, RPG ou título..."
              className="pl-9"
              aria-label="Buscar por jogo ou título da mesa"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={isPending}>
            Buscar
          </Button>
        </form>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center">
          <Select
            value={category}
            onValueChange={(value) => {
              if (!value) return;
              setCategory(value);
              pushParams({ tipo: value });
            }}
          >
            <SelectTrigger className="w-full lg:w-40" aria-label="Filtrar por tipo">
              <SelectValue>
                {(val: string | null) => {
                  if (!val || val === "all") return "Todos os tipos";
                  if (val === "boardgame" || val === "rpg" || val === "both") {
                    return TABLE_CATEGORY_LABELS[val];
                  }
                  return val;
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              {TABLE_CATEGORY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={neighborhood}
            onValueChange={(value) => {
              if (!value) return;
              setNeighborhood(value);
              pushParams({ bairro: value });
            }}
          >
            <SelectTrigger
              className="w-full lg:w-44"
              aria-label="Filtrar por bairro"
            >
              <SelectValue>
                {(val: string | null) =>
                  !val || val === "all" ? "Todos os bairros" : val
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os bairros</SelectItem>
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

          <Select
            value={difficulty}
            onValueChange={(value) => {
              if (!value) return;
              setDifficulty(value);
              pushParams({ dificuldade: value });
            }}
          >
            <SelectTrigger
              className="w-full lg:w-40"
              aria-label="Filtrar por dificuldade"
            >
              <SelectValue>
                {(val: string | null) => {
                  if (!val || val === "all") return "Dificuldade";
                  if (val === "light" || val === "medium" || val === "heavy") {
                    return DIFFICULTY_LABELS[val];
                  }
                  return val;
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas dificuldades</SelectItem>
              {DIFFICULTY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant={openOnly ? "default" : "outline"}
            onClick={() => {
              const next = !openOnly;
              setOpenOnly(next);
              pushParams({ vagas: next });
            }}
            disabled={isPending}
            className={cn(
              "justify-center gap-1.5",
              openOnly && "bg-primary text-primary-foreground"
            )}
          >
            <Filter className="size-3.5" />
            Vagas abertas
          </Button>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-2.5 flex items-center justify-between border-t border-border/70 pt-2 text-xs text-muted-foreground">
          <span>Filtros ativos</span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={handleClear}
            disabled={isPending}
            className="gap-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            Limpar
          </Button>
        </div>
      )}
    </div>
  );
}
