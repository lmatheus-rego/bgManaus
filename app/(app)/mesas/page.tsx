import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  GAME_TABLE_SAFE_COLUMNS,
  NEIGHBORHOOD_ALIASES,
  isValidManausNeighborhood,
  normalizeNeighborhood,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import type { GameTableSafe, TableDifficulty } from "@/types/database";
import { MesasFilters } from "@/components/mesas/mesas-filters";
import {
  MesasView,
  type EnrichedMesaTable,
  type MesaGameSummary,
  type MesaHostSummary,
} from "@/components/mesas/mesas-view";
import type { SeatingPlayer } from "@/components/mesas/table-seating-diagram";
import { buttonVariants } from "@/components/ui/button";

export const dynamic = "force-dynamic";

interface MesasPageProps {
  searchParams: Promise<{
    bairro?: string;
    dificuldade?: string;
    jogo?: string;
    vagas?: string;
  }>;
}

export default async function MesasPage({ searchParams }: MesasPageProps) {
  const params = await searchParams;
  const bairroParam = params.bairro?.trim() ?? "";
  const dificuldadeParam = params.dificuldade?.trim() ?? "";
  const jogoParam = params.jogo?.trim() ?? "";
  const vagasAbertas = params.vagas === "abertas";

  const validNeighborhood =
    bairroParam && isValidManausNeighborhood(bairroParam)
      ? normalizeNeighborhood(bairroParam)
      : undefined;

  const validDifficulty: TableDifficulty | undefined =
    dificuldadeParam === "light" ||
    dificuldadeParam === "medium" ||
    dificuldadeParam === "heavy"
      ? dificuldadeParam
      : undefined;

  let enrichedTables: EnrichedMesaTable[] = [];

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (hasSupabaseEnv) {
    try {
      const supabase = await createClient();

      let query = supabase
        .from("game_tables")
        .select(GAME_TABLE_SAFE_COLUMNS)
        .order("scheduled_at", { ascending: true });

      if (validNeighborhood) {
        const aliasMatches = Object.entries(NEIGHBORHOOD_ALIASES)
          .filter(([, target]) => target === validNeighborhood)
          .map(([alias]) => alias);

        if (aliasMatches.length > 0) {
          query = query.in("neighborhood", [validNeighborhood, ...aliasMatches]);
        } else {
          query = query.eq("neighborhood", validNeighborhood);
        }
      }

      if (validDifficulty) {
        query = query.eq("difficulty", validDifficulty);
      }

      if (vagasAbertas) {
        query = query.eq("status", "open");
      }

      const { data: tablesData } = await query;
      const tables = (tablesData ?? []) as GameTableSafe[];

      if (tables.length > 0) {
        const tableIds = tables.map((t) => t.id);

        const [tableGamesRes, participantsRes] = await Promise.all([
          supabase
            .from("table_games")
            .select("table_id, game_id")
            .in("table_id", tableIds),
          supabase
            .from("table_participants")
            .select("table_id, user_id, status")
            .in("table_id", tableIds)
            .in("status", ["approved", "pending"])
            .order("created_at", { ascending: true }),
        ]);

        const participantRows = participantsRes.data ?? [];
        const profileIds = Array.from(
          new Set([
            ...tables.map((t) => t.host_id),
            ...participantRows
              .filter((p) => p.status === "approved")
              .map((p) => p.user_id),
          ])
        );

        const profileMap = new Map<string, MesaHostSummary>();
        if (profileIds.length > 0) {
          const { data: profilesData } = await supabase
            .from("profiles")
            .select("id, username, full_name, avatar_url")
            .in("id", profileIds);

          for (const p of profilesData ?? []) {
            profileMap.set(p.id, p);
          }
        }

        const tableGameLinks = tableGamesRes.data ?? [];
        const uniqueGameIds = Array.from(
          new Set(tableGameLinks.map((link) => link.game_id))
        );

        const gameMap = new Map<string, MesaGameSummary>();
        if (uniqueGameIds.length > 0) {
          const { data: gamesData } = await supabase
            .from("games")
            .select("id, title, original_title, cover_url")
            .in("id", uniqueGameIds);

          for (const g of gamesData ?? []) {
            gameMap.set(g.id, g);
          }
        }

        const gamesByTable = new Map<string, MesaGameSummary[]>();
        for (const link of tableGameLinks) {
          const game = gameMap.get(link.game_id);
          if (!game) continue;
          const list = gamesByTable.get(link.table_id) ?? [];
          list.push(game);
          gamesByTable.set(link.table_id, list);
        }

        const approvedPlayersByTable = new Map<string, SeatingPlayer[]>();
        const pendingCountByTable = new Map<string, number>();

        for (const p of participantRows) {
          if (p.status === "approved") {
            const prof = profileMap.get(p.user_id);
            const list = approvedPlayersByTable.get(p.table_id) ?? [];
            list.push({
              name: prof?.full_name || prof?.username || "Jogador",
              username: prof?.username,
            });
            approvedPlayersByTable.set(p.table_id, list);
          } else if (p.status === "pending") {
            pendingCountByTable.set(
              p.table_id,
              (pendingCountByTable.get(p.table_id) ?? 0) + 1
            );
          }
        }

        enrichedTables = tables.map((table) => {
          const approvedPlayers = approvedPlayersByTable.get(table.id) ?? [];
          const approvedCount = approvedPlayers.length;
          const pendingCount = pendingCountByTable.get(table.id) ?? 0;

          return {
            table,
            host: profileMap.get(table.host_id) ?? null,
            games: gamesByTable.get(table.id) ?? [],
            approvedPlayers,
            approvedCount,
            pendingCount,
            occupiedSeats: approvedCount + 1,
          };
        });
      }
    } catch {
      enrichedTables = [];
    }
  }

  // Filtros de busca textual (título da mesa ou jogo) e vagas abertas
  const searchLower = jogoParam.toLowerCase();
  const filteredTables = enrichedTables.filter((item) => {
    if (vagasAbertas) {
      if (
        item.table.status !== "open" ||
        item.occupiedSeats >= item.table.max_players
      ) {
        return false;
      }
    }

    if (searchLower) {
      const titleMatch = item.table.title.toLowerCase().includes(searchLower);
      const gameMatch = item.games.some(
        (g) =>
          g.title.toLowerCase().includes(searchLower) ||
          (g.original_title?.toLowerCase().includes(searchLower) ?? false)
      );
      if (!titleMatch && !gameMatch) {
        return false;
      }
    }

    return true;
  });

  // Ordenar mesas ativas primeiro, depois encerradas/canceladas
  filteredTables.sort((a, b) => {
    const aInactive =
      a.table.status === "cancelled" || a.table.status === "finished";
    const bInactive =
      b.table.status === "cancelled" || b.table.status === "finished";
    if (aInactive !== bInactive) return aInactive ? 1 : -1;
    const timeA = new Date(a.table.scheduled_at).getTime();
    const timeB = new Date(b.table.scheduled_at).getTime();
    return aInactive ? timeB - timeA : timeA - timeB;
  });

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Mesas Presenciais em Manaus
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Encontre partidas abertas perto do seu bairro ou organize a próxima
            jogatina da comunidade.
          </p>
        </div>
        <Link
          href="/mesas/nova"
          className={buttonVariants({
            className: "gap-1.5 self-start sm:self-auto",
          })}
        >
          <Plus className="size-4" />
          Nova Mesa
        </Link>
      </div>

      {/* Filtros */}
      <Suspense
        fallback={
          <div className="h-20 rounded-xl border border-border bg-card" />
        }
      >
        <MesasFilters
          initialNeighborhood={validNeighborhood ?? "all"}
          initialDifficulty={validDifficulty ?? "all"}
          initialQuery={jogoParam}
          initialOpenOnly={vagasAbertas}
        />
      </Suspense>

      {/* Listagem em Grade com Desenho da Mesa ou Mapa de Manaus */}
      <MesasView tables={filteredTables} />
    </div>
  );
}
