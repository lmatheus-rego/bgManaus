import { NextRequest, NextResponse } from "next/server";
import { BUILT_IN_GAMES } from "@/lib/constants/games-seed";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Database, Game } from "@/types/database";

type GameInsert = Database["public"]["Tables"]["games"]["Insert"];

const BGDB_BASE_URL = "https://api.theboardgamedb.com";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function clampWeight(value: unknown): number | null {
  const num = normalizeNumber(value);
  if (num === null || num < 1 || num > 5) return null;
  return Number(num.toFixed(2));
}

function positiveInt(value: unknown): number | null {
  const num = normalizeNumber(value);
  if (num === null) return null;
  const rounded = Math.round(num);
  return rounded > 0 ? rounded : null;
}

function resolveBgdbImageUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${BGDB_BASE_URL}${trimmed}`;
  }
  return `${BGDB_BASE_URL}/${trimmed}`;
}

function normalizeMechanics(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.nm_mecanica === "string") return obj.nm_mecanica.trim();
        if (typeof obj.name === "string") return obj.name.trim();
      }
      return "";
    })
    .filter(Boolean);
}

function toPendingGame(seed: GameInsert): Game {
  const ext = seed.external_id ?? `manual:${seed.title}`;
  return {
    id: `pending:${ext}`,
    external_id: ext,
    source: seed.source ?? "manual",
    title: seed.title,
    original_title: seed.original_title ?? null,
    cover_url: seed.cover_url ?? null,
    weight: seed.weight ?? null,
    playtime_minutes: seed.playtime_minutes ?? null,
    min_players: seed.min_players ?? null,
    max_players: seed.max_players ?? null,
    mechanics: seed.mechanics ?? [],
    created_at: new Date().toISOString(),
  };
}

async function fetchFromLudopedia(
  query: string,
  token: string
): Promise<GameInsert[]> {
  try {
    const url = new URL("https://ludopedia.com.br/api/v1/jogos");
    url.searchParams.set("search", query);
    url.searchParams.set("rows", "10");

    const response = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (!response.ok) return [];
    const payload = (await response.json()) as {
      jogos?: Array<Record<string, unknown>>;
    };
    const list = Array.isArray(payload.jogos) ? payload.jogos : [];

    return list
      .filter((item) => item.id_jogo && item.nm_jogo)
      .map((item): GameInsert => {
        const title = String(item.nm_jogo).trim();
        const original =
          typeof item.nm_jogo_original === "string" &&
          item.nm_jogo_original.trim()
            ? item.nm_jogo_original.trim()
            : null;
        return {
          external_id: `ludopedia:${String(item.id_jogo)}`,
          source: "ludopedia",
          title,
          original_title: original,
          cover_url:
            typeof item.thumb === "string"
              ? item.thumb
              : typeof item.capa === "string"
                ? item.capa
                : null,
          weight: clampWeight(item.peso ?? item.weight),
          playtime_minutes: positiveInt(item.tempo_jogo ?? item.playtime),
          min_players: positiveInt(item.qt_jogadores_min ?? item.min_players),
          max_players: positiveInt(item.qt_jogadores_max ?? item.max_players),
          mechanics: normalizeMechanics(item.mecanicas),
        };
      });
  } catch {
    return [];
  }
}

async function fetchFromBoardGameDB(query: string): Promise<GameInsert[]> {
  try {
    const url = new URL(`${BGDB_BASE_URL}/v1/search`);
    url.searchParams.set("q", query);
    url.searchParams.set("lang", "pt");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "MesaAbertaManaus/1.0",
      },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });

    if (!response.ok) return [];
    const payload = (await response.json()) as
      | Array<Record<string, unknown>>
      | { data?: Array<Record<string, unknown>>; games?: Array<Record<string, unknown>> };

    const rawList = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.games)
          ? payload.games
          : [];

    return rawList
      .filter(
        (item) =>
          (item.id || item.slug) &&
          (item.title_pt || item.name_pt || item.name || item.title)
      )
      .slice(0, 12)
      .map((item): GameInsert => {
        const rawId = String(item.slug ?? item.id);
        const titlePt = String(
          item.title_pt ?? item.name_pt ?? item.name ?? item.title
        ).trim();
        const original =
          typeof item.originalName === "string" && item.originalName.trim()
            ? item.originalName.trim()
            : typeof item.original_title === "string" &&
                item.original_title.trim()
              ? item.original_title.trim()
              : typeof item.name === "string" && item.name.trim() !== titlePt
                ? item.name.trim()
                : null;

        const playersObj =
          item.players && typeof item.players === "object"
            ? (item.players as Record<string, unknown>)
            : null;
        const complexityObj =
          item.complexity && typeof item.complexity === "object"
            ? (item.complexity as Record<string, unknown>)
            : null;
        const playingTimeObj =
          item.playingTime && typeof item.playingTime === "object"
            ? (item.playingTime as Record<string, unknown>)
            : null;

        const coverUrl =
          resolveBgdbImageUrl(item.medium) ??
          resolveBgdbImageUrl(item.thumbnail) ??
          resolveBgdbImageUrl(item.image) ??
          resolveBgdbImageUrl(item.cover_url) ??
          resolveBgdbImageUrl(item.image_url);

        return {
          external_id: `bgdb:${rawId}`,
          source: "bgdb",
          title: titlePt,
          original_title: original,
          cover_url: coverUrl,
          weight: clampWeight(
            complexityObj?.average ?? item.weight ?? item.complexity
          ),
          playtime_minutes: positiveInt(
            playingTimeObj?.max ??
              playingTimeObj?.min ??
              item.playtime_minutes ??
              item.playtime ??
              item.playing_time
          ),
          min_players: positiveInt(playersObj?.min ?? item.min_players),
          max_players: positiveInt(playersObj?.max ?? item.max_players),
          mechanics: normalizeMechanics(item.mechanics),
        };
      });
  } catch {
    return [];
  }
}

function mergeGameResults(base: Game[], incoming: Game[]): Game[] {
  const seenIds = new Set(base.map((g) => g.id));
  const seenExternal = new Set(
    base.map((g) => g.external_id).filter(Boolean) as string[]
  );
  const seenTitles = new Set(base.map((g) => normalizeText(g.title)));

  const merged = [...base];
  for (const item of incoming) {
    const ext = item.external_id;
    const normTitle = normalizeText(item.title);
    if (seenIds.has(item.id)) continue;
    if (ext && seenExternal.has(ext)) continue;
    if (seenTitles.has(normTitle)) continue;

    seenIds.add(item.id);
    if (ext) seenExternal.add(ext);
    seenTitles.add(normTitle);
    merged.push(item);
  }
  return merged;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const normalizedQuery = normalizeText(query);

  const builtInMatches: GameInsert[] =
    query.length < 2
      ? BUILT_IN_GAMES.slice(0, 12).map((g) => ({ ...g }))
      : BUILT_IN_GAMES.filter((g) => {
          const t = normalizeText(g.title);
          const orig = g.original_title ? normalizeText(g.original_title) : "";
          const isDndAlias =
            (normalizedQuery === "d&d" || normalizedQuery === "dnd") &&
            t.includes("dungeons");
          return (
            t.includes(normalizedQuery) ||
            orig.includes(normalizedQuery) ||
            isDndAlias
          );
        }).map((g) => ({ ...g }));

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabase) {
    return NextResponse.json({
      games: builtInMatches.slice(0, 15).map(toPendingGame),
    });
  }

  try {
    const supabase = await createClient();

    // 1. Sugestões iniciais quando o usuário ainda não digitou >= 2 caracteres
    if (query.length < 2) {
      const { data: popularGames } = await supabase
        .from("games")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(12);

      const dbList = popularGames ?? [];
      const combined = mergeGameResults(
        dbList,
        builtInMatches.map(toPendingGame)
      );
      return NextResponse.json({ games: combined.slice(0, 12) });
    }

    // 2. Busca no banco Supabase
    const safePattern = query.replace(/[%_,()]/g, " ").trim();
    const { data: localGames } = safePattern
      ? await supabase
          .from("games")
          .select("*")
          .or(
            `title.ilike.%${safePattern}%,original_title.ilike.%${safePattern}%`
          )
          .order("title", { ascending: true })
          .limit(15)
      : { data: [] as Game[] };

    let results: Game[] = [...(localGames ?? [])];

    // 3. Coleta candidatos do catálogo embutido + APIs externas (Ludopedia / BGDB)
    const candidateInserts: GameInsert[] = [...builtInMatches];

    if (results.length + candidateInserts.length < 8) {
      const ludopediaToken = process.env.LUDOPEDIA_ACCESS_TOKEN?.trim();
      if (ludopediaToken) {
        const ludoGames = await fetchFromLudopedia(query, ludopediaToken);
        candidateInserts.push(...ludoGames);
      }
      const bgdbGames = await fetchFromBoardGameDB(query);
      candidateInserts.push(...bgdbGames);
    } else if (results.length < 5) {
      const bgdbGames = await fetchFromBoardGameDB(query);
      candidateInserts.push(...bgdbGames);
    }

    // 4. Tenta persistir candidatos no Supabase (admin ou usuário logado);
    //    se o banco rejeitar (ex.: visitante anônimo), ainda retorna como pending!
    if (candidateInserts.length > 0) {
      const dedupedExternal = Array.from(
        new Map(
          candidateInserts
            .filter((g) => g.external_id)
            .map((g) => [g.external_id as string, g])
        ).values()
      );

      let persistedGames: Game[] = [];
      const admin = createAdminClient();
      const writer = admin ?? supabase;

      if (dedupedExternal.length > 0) {
        const { data: upserted } = await writer
          .from("games")
          .upsert(dedupedExternal, { onConflict: "external_id" })
          .select("*");

        if (upserted && upserted.length > 0) {
          persistedGames = upserted;
        }
      }

      results = mergeGameResults(
        results,
        persistedGames.length > 0
          ? persistedGames
          : dedupedExternal.map(toPendingGame)
      );
    }

    return NextResponse.json({ games: results.slice(0, 15) });
  } catch {
    return NextResponse.json({
      games: builtInMatches.slice(0, 15).map(toPendingGame),
    });
  }
}
