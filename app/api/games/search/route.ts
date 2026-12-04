import { NextRequest, NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Database, Game } from "@/types/database";

type GameInsert = Database["public"]["Tables"]["games"]["Insert"];

const BGDB_BASE_URL = "https://api.theboardgamedb.com";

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
        "User-Agent": "BG-Manaus/2.0",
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

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabase) {
    return NextResponse.json({ games: [] satisfies Game[] });
  }

  try {
    const supabase = await createClient();

    // Sugestões populares iniciais quando o usuário ainda não digitou >= 2 letras
    if (query.length < 2) {
      const { data: popularGames } = await supabase
        .from("games")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);

      return NextResponse.json({ games: popularGames ?? [] });
    }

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

    const results: Game[] = [...(localGames ?? [])];

    if (results.length < 5) {
      const externalCandidates: GameInsert[] = [];
      const ludopediaToken = process.env.LUDOPEDIA_ACCESS_TOKEN?.trim();

      if (ludopediaToken) {
        const ludoGames = await fetchFromLudopedia(query, ludopediaToken);
        externalCandidates.push(...ludoGames);
      }

      if (results.length + externalCandidates.length < 8) {
        const bgdbGames = await fetchFromBoardGameDB(query);
        externalCandidates.push(...bgdbGames);
      }

      if (externalCandidates.length > 0) {
        const writer = createAdminClient() ?? supabase;
        const dedupedExternal = Array.from(
          new Map(
            externalCandidates
              .filter((g) => g.external_id)
              .map((g) => [g.external_id as string, g])
          ).values()
        );

        if (dedupedExternal.length > 0) {
          const { data: upserted } = await writer
            .from("games")
            .upsert(dedupedExternal, { onConflict: "external_id" })
            .select("*");

          if (upserted) {
            for (const g of upserted) {
              if (!results.some((existing) => existing.id === g.id)) {
                results.push(g);
              }
            }
          }
        }
      }
    }

    return NextResponse.json({ games: results.slice(0, 15) });
  } catch {
    return NextResponse.json({ games: [] satisfies Game[] });
  }
}
