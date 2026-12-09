"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BUILT_IN_GAMES } from "@/lib/constants/games-seed";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { ActionResult, Database, Game } from "@/types/database";

type GameInsert = Database["public"]["Tables"]["games"]["Insert"];
type UserGameInsert = Database["public"]["Tables"]["user_games"]["Insert"];

const BGDB_BASE_URL = "https://api.theboardgamedb.com";

const importItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Nome do jogo inválido.")
    .max(160, "O nome do jogo deve ter no máximo 160 caracteres."),
  isOwned: z.boolean().default(true),
  wantToPlay: z.boolean().default(false),
  isFavorite: z.boolean().default(false),
});

const importBatchSchema = z
  .array(importItemSchema)
  .min(1, "Informe pelo menos 1 jogo para importar.")
  .max(250, "Você pode importar no máximo 250 jogos por lote.");

export interface ImportCollectionItemInput {
  title: string;
  isOwned: boolean;
  wantToPlay: boolean;
  isFavorite: boolean;
}

export interface ImportCollectionSummary {
  importedCount: number;
  createdGamesCount: number;
  skippedCount: number;
}

function normalizeTitle(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function slugifyExternalId(value: string): string {
  const base = normalizeTitle(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return `manual:import:${base || "jogo"}`;
}

function normalizeNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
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
  if (trimmed.startsWith("/")) return `${BGDB_BASE_URL}${trimmed}`;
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

async function searchBestBgdbMatch(title: string): Promise<GameInsert | null> {
  try {
    const url = new URL(`${BGDB_BASE_URL}/v1/search`);
    url.searchParams.set("q", title);
    url.searchParams.set("lang", "pt");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "MesaAbertaManaus/1.0",
      },
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });

    if (!response.ok) return null;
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

    if (rawList.length === 0) return null;
    const normTarget = normalizeTitle(title);

    const best =
      rawList.find((item) => {
        const pt = String(
          item.title_pt ?? item.name_pt ?? item.name ?? item.title ?? ""
        );
        const orig = String(item.originalName ?? item.original_title ?? "");
        return (
          normalizeTitle(pt) === normTarget ||
          normalizeTitle(orig) === normTarget
        );
      }) ?? rawList[0];

    if (!best) return null;
    const rawId = best.slug ?? best.id;
    const titlePt = String(
      best.title_pt ?? best.name_pt ?? best.name ?? best.title ?? ""
    ).trim();
    if (!rawId || !titlePt) return null;

    const playersObj =
      best.players && typeof best.players === "object"
        ? (best.players as Record<string, unknown>)
        : null;
    const complexityObj =
      best.complexity && typeof best.complexity === "object"
        ? (best.complexity as Record<string, unknown>)
        : null;
    const playingTimeObj =
      best.playingTime && typeof best.playingTime === "object"
        ? (best.playingTime as Record<string, unknown>)
        : null;

    const original =
      typeof best.originalName === "string" && best.originalName.trim()
        ? best.originalName.trim()
        : typeof best.original_title === "string" &&
            best.original_title.trim()
          ? best.original_title.trim()
          : typeof best.name === "string" && best.name.trim() !== titlePt
            ? best.name.trim()
            : null;

    return {
      external_id: `bgdb:${String(rawId)}`,
      source: "bgdb",
      title: titlePt,
      original_title: original,
      cover_url:
        resolveBgdbImageUrl(best.medium) ??
        resolveBgdbImageUrl(best.thumbnail) ??
        resolveBgdbImageUrl(best.image) ??
        resolveBgdbImageUrl(best.cover_url) ??
        resolveBgdbImageUrl(best.image_url),
      weight: clampWeight(
        complexityObj?.average ?? best.weight ?? best.complexity
      ),
      playtime_minutes: positiveInt(
        playingTimeObj?.max ??
          playingTimeObj?.min ??
          best.playtime_minutes ??
          best.playtime ??
          best.playing_time
      ),
      min_players: positiveInt(playersObj?.min ?? best.min_players),
      max_players: positiveInt(playersObj?.max ?? best.max_players),
      mechanics: normalizeMechanics(best.mechanics),
    };
  } catch {
    return null;
  }
}

async function mergeGamesIntoUserLudoteca(
  userId: string,
  resolvedItems: Array<{
    gameId: string;
    isOwned: boolean;
    wantToPlay: boolean;
    isFavorite: boolean;
  }>
): Promise<number> {
  if (resolvedItems.length === 0) return 0;

  const supabase = await createClient();
  const gameIds = resolvedItems.map((item) => item.gameId);

  const { data: existingRows } = await supabase
    .from("user_games")
    .select(
      "game_id, is_owned, is_favorite, want_to_play, listing_type, price, condition, description, photos"
    )
    .eq("user_id", userId)
    .in("game_id", gameIds);

  const existingByGameId = new Map(
    (existingRows ?? []).map((row) => [row.game_id, row])
  );

  const upsertPayload: UserGameInsert[] = resolvedItems.map((item) => {
    const existing = existingByGameId.get(item.gameId);
    const nextOwned = Boolean(existing?.is_owned) || item.isOwned;
    const nextWant = Boolean(existing?.want_to_play) || item.wantToPlay;
    const nextFav = Boolean(existing?.is_favorite) || item.isFavorite;

    return {
      user_id: userId,
      game_id: item.gameId,
      is_owned: nextOwned || (!nextWant && !nextFav),
      want_to_play: nextWant,
      is_favorite: nextFav,
      listing_type: existing?.listing_type ?? "none",
      price: existing?.price ?? null,
      condition: existing?.condition ?? null,
      description: existing?.description ?? null,
      photos: existing?.photos ?? [],
    };
  });

  const { error } = await supabase
    .from("user_games")
    .upsert(upsertPayload, { onConflict: "user_id,game_id" });

  if (error) {
    throw new Error(error.message);
  }

  return upsertPayload.length;
}

export async function importCollectionBatchAction(
  items: ImportCollectionItemInput[]
): Promise<ActionResult<ImportCollectionSummary>> {
  const parsed = importBatchSchema.safeParse(items);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Lista inválida para importação na ludoteca.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para importar sua coleção.",
    };
  }

  // Deduplica entradas preservando união de flags
  const dedupedMap = new Map<string, ImportCollectionItemInput>();
  for (const raw of parsed.data) {
    const key = normalizeTitle(raw.title);
    if (!key) continue;
    const prev = dedupedMap.get(key);
    if (prev) {
      dedupedMap.set(key, {
        title: prev.title,
        isOwned: prev.isOwned || raw.isOwned,
        wantToPlay: prev.wantToPlay || raw.wantToPlay,
        isFavorite: prev.isFavorite || raw.isFavorite,
      });
    } else {
      dedupedMap.set(key, {
        title: raw.title.trim(),
        isOwned: raw.isOwned || (!raw.wantToPlay && !raw.isFavorite),
        wantToPlay: raw.wantToPlay,
        isFavorite: raw.isFavorite,
      });
    }
  }

  const dedupedItems = Array.from(dedupedMap.values());
  const skippedCount = Math.max(0, parsed.data.length - dedupedItems.length);

  if (dedupedItems.length === 0) {
    return {
      success: false,
      error: "Nenhum nome de jogo válido foi encontrado na lista.",
    };
  }

  // Carrega catálogo atual de jogos para casar nomes existentes
  const { data: existingGames } = await supabase
    .from("games")
    .select("id, title, original_title, external_id")
    .limit(5000);

  const byNormTitle = new Map<string, string>();
  const byExternalId = new Map<string, string>();

  for (const g of existingGames ?? []) {
    byNormTitle.set(normalizeTitle(g.title), g.id);
    if (g.original_title) {
      byNormTitle.set(normalizeTitle(g.original_title), g.id);
    }
    if (g.external_id) {
      byExternalId.set(g.external_id, g.id);
    }
  }

  const seedByNormTitle = new Map<string, GameInsert>();
  for (const seed of BUILT_IN_GAMES) {
    seedByNormTitle.set(normalizeTitle(seed.title), { ...seed });
    if (seed.original_title) {
      seedByNormTitle.set(normalizeTitle(seed.original_title), { ...seed });
    }
  }

  const missingToResolve: ImportCollectionItemInput[] = [];
  const matchedByNormTitle = new Map<string, string>();

  for (const item of dedupedItems) {
    const norm = normalizeTitle(item.title);
    const existingId = byNormTitle.get(norm);
    if (existingId) {
      matchedByNormTitle.set(norm, existingId);
    } else {
      missingToResolve.push(item);
    }
  }

  const insertsNeeded: Array<{ norm: string; payload: GameInsert }> = [];
  const externalLookupQueue: ImportCollectionItemInput[] = [];

  for (const item of missingToResolve) {
    const norm = normalizeTitle(item.title);
    const seed = seedByNormTitle.get(norm);
    if (seed) {
      insertsNeeded.push({ norm, payload: seed });
    } else {
      externalLookupQueue.push(item);
    }
  }

  // Para até 25 jogos não encontrados localmente, tenta enriquecer capa/dados via BGDB em pequenos lotes
  const enrichLimit = 25;
  const toEnrich = externalLookupQueue.slice(0, enrichLimit);
  const directManual = externalLookupQueue.slice(enrichLimit);

  for (let i = 0; i < toEnrich.length; i += 5) {
    const chunk = toEnrich.slice(i, i + 5);
    const results = await Promise.all(
      chunk.map((item) => searchBestBgdbMatch(item.title))
    );
    chunk.forEach((item, idx) => {
      const norm = normalizeTitle(item.title);
      const match = results[idx];
      if (match) {
        insertsNeeded.push({
          norm,
          payload: match,
        });
      } else {
        insertsNeeded.push({
          norm,
          payload: {
            external_id: slugifyExternalId(item.title),
            source: "manual",
            title: item.title,
            mechanics: [],
          },
        });
      }
    });
  }

  for (const item of directManual) {
    const norm = normalizeTitle(item.title);
    insertsNeeded.push({
      norm,
      payload: {
        external_id: slugifyExternalId(item.title),
        source: "manual",
        title: item.title,
        mechanics: [],
      },
    });
  }

  let createdGamesCount = 0;

  if (insertsNeeded.length > 0) {
    const uniquePayloads = Array.from(
      new Map(
        insertsNeeded.map((entry) => [
          entry.payload.external_id ?? entry.norm,
          entry.payload,
        ])
      ).values()
    );

    const writer = createAdminClient() ?? supabase;

    // Separa registros já conhecidos pelo external_id para evitar duplicação
    const needUpsert = uniquePayloads.filter(
      (p) => !p.external_id || !byExternalId.has(p.external_id)
    );

    if (needUpsert.length > 0) {
      const { data: upsertedGames, error: upsertError } = await writer
        .from("games")
        .upsert(needUpsert, { onConflict: "external_id" })
        .select("id, title, original_title, external_id");

      if (upsertError) {
        return {
          success: false,
          error: `Não foi possível cadastrar os jogos no catálogo: ${upsertError.message}`,
        };
      }

      createdGamesCount = upsertedGames?.length ?? 0;

      for (const g of upsertedGames ?? []) {
        byNormTitle.set(normalizeTitle(g.title), g.id);
        if (g.original_title) {
          byNormTitle.set(normalizeTitle(g.original_title), g.id);
        }
        if (g.external_id) {
          byExternalId.set(g.external_id, g.id);
        }
      }
    }

    for (const entry of insertsNeeded) {
      const id =
        (entry.payload.external_id
          ? byExternalId.get(entry.payload.external_id)
          : undefined) ??
        byNormTitle.get(entry.norm) ??
        byNormTitle.get(normalizeTitle(entry.payload.title));
      if (id) {
        matchedByNormTitle.set(entry.norm, id);
      }
    }
  }

  const resolvedUserItems = dedupedItems
    .map((item) => {
      const gameId = matchedByNormTitle.get(normalizeTitle(item.title));
      if (!gameId) return null;
      return {
        gameId,
        isOwned: item.isOwned,
        wantToPlay: item.wantToPlay,
        isFavorite: item.isFavorite,
      };
    })
    .filter(
      (
        row
      ): row is {
        gameId: string;
        isOwned: boolean;
        wantToPlay: boolean;
        isFavorite: boolean;
      } => row !== null
    );

  try {
    const importedCount = await mergeGamesIntoUserLudoteca(
      user.id,
      resolvedUserItems
    );

    revalidatePath("/meu-perfil");
    revalidatePath("/");

    return {
      success: true,
      data: {
        importedCount,
        createdGamesCount,
        skippedCount,
      },
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Não foi possível salvar os jogos na sua ludoteca.",
    };
  }
}

interface LudopediaCollectionEntry {
  id_jogo: number | string;
  nm_jogo: string;
  nm_jogo_original?: string | null;
  thumb?: string | null;
  capa?: string | null;
  peso?: number | string | null;
  tempo_jogo?: number | string | null;
  qt_jogadores_min?: number | string | null;
  qt_jogadores_max?: number | string | null;
  mecanicas?: unknown;
  fl_tem?: number | boolean | null;
  fl_quer?: number | boolean | null;
  fl_favorito?: number | boolean | null;
}

async function fetchLudopediaList(
  token: string,
  listParam: "colecao" | "jogos_desejados" | "favoritos"
): Promise<{ ok: boolean; entries: LudopediaCollectionEntry[]; error?: string }> {
  const entries: LudopediaCollectionEntry[] = [];
  const maxPages = 15;

  for (let page = 1; page <= maxPages; page += 1) {
    const url = new URL("https://ludopedia.com.br/api/v1/colecao");
    url.searchParams.set("lista", listParam);
    url.searchParams.set("rows", "100");
    url.searchParams.set("page", String(page));

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          entries,
          error:
            "Autorização da Ludopedia expirada ou bloqueada. Reconecte sua conta ou use a importação por CSV/lista.",
        };
      }
      break;
    }

    const data = (await res.json()) as {
      colecao?: LudopediaCollectionEntry[];
      jogos?: LudopediaCollectionEntry[];
    };
    const batch = Array.isArray(data.colecao)
      ? data.colecao
      : Array.isArray(data.jogos)
        ? data.jogos
        : [];

    if (batch.length === 0) break;
    entries.push(...batch);
    if (batch.length < 100) break;
  }

  return { ok: true, entries };
}

export async function syncLudopediaCollectionAction(): Promise<
  ActionResult<ImportCollectionSummary>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para sincronizar sua coleção.",
    };
  }

  const { data: connection, error: connError } = await supabase
    .from("user_ludopedia_connections")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (connError) {
    return {
      success: false,
      error:
        "Tabela de conexão Ludopedia pendente. Execute a migration 0007 no Supabase ou use a importação por CSV/lista.",
    };
  }

  if (!connection?.access_token) {
    return {
      success: false,
      error: "Conecte sua conta da Ludopedia primeiro para sincronizar.",
    };
  }

  const [ownedRes, wishRes, favRes] = await Promise.all([
    fetchLudopediaList(connection.access_token, "colecao"),
    fetchLudopediaList(connection.access_token, "jogos_desejados"),
    fetchLudopediaList(connection.access_token, "favoritos"),
  ]);

  if (!ownedRes.ok) {
    return {
      success: false,
      error: ownedRes.error ?? "Falha ao consultar coleção na Ludopedia.",
    };
  }

  const mergedByExtId = new Map<
    string,
    {
      gamePayload: GameInsert;
      isOwned: boolean;
      wantToPlay: boolean;
      isFavorite: boolean;
    }
  >();

  function ingest(
    list: LudopediaCollectionEntry[],
    flag: "owned" | "wish" | "fav"
  ) {
    for (const item of list) {
      if (!item.id_jogo || !item.nm_jogo) continue;
      const extId = `ludopedia:${String(item.id_jogo)}`;
      const existing = mergedByExtId.get(extId);

      const gamePayload: GameInsert = {
        external_id: extId,
        source: "ludopedia",
        title: String(item.nm_jogo).trim(),
        original_title:
          typeof item.nm_jogo_original === "string" &&
          item.nm_jogo_original.trim()
            ? item.nm_jogo_original.trim()
            : null,
        cover_url:
          typeof item.thumb === "string"
            ? item.thumb
            : typeof item.capa === "string"
              ? item.capa
              : null,
        weight: clampWeight(item.peso),
        playtime_minutes: positiveInt(item.tempo_jogo),
        min_players: positiveInt(item.qt_jogadores_min),
        max_players: positiveInt(item.qt_jogadores_max),
        mechanics: normalizeMechanics(item.mecanicas),
      };

      mergedByExtId.set(extId, {
        gamePayload: existing?.gamePayload ?? gamePayload,
        isOwned:
          (existing?.isOwned ?? false) ||
          flag === "owned" ||
          Boolean(item.fl_tem),
        wantToPlay:
          (existing?.wantToPlay ?? false) ||
          flag === "wish" ||
          Boolean(item.fl_quer),
        isFavorite:
          (existing?.isFavorite ?? false) ||
          flag === "fav" ||
          Boolean(item.fl_favorito),
      });
    }
  }

  ingest(ownedRes.entries, "owned");
  if (wishRes.ok) ingest(wishRes.entries, "wish");
  if (favRes.ok) ingest(favRes.entries, "fav");

  const allEntries = Array.from(mergedByExtId.values());
  if (allEntries.length === 0) {
    return {
      success: true,
      data: {
        importedCount: 0,
        createdGamesCount: 0,
        skippedCount: 0,
      },
    };
  }

  const writer = createAdminClient() ?? supabase;
  const { data: upsertedGames, error: gamesError } = await writer
    .from("games")
    .upsert(
      allEntries.map((e) => e.gamePayload),
      { onConflict: "external_id" }
    )
    .select("id, external_id");

  if (gamesError || !upsertedGames) {
    return {
      success: false,
      error:
        gamesError?.message ??
        "Não foi possível salvar os jogos da Ludopedia no catálogo.",
    };
  }

  const gameIdByExt = new Map(
    (upsertedGames as Array<Pick<Game, "id" | "external_id">>)
      .filter((g) => g.external_id)
      .map((g) => [g.external_id as string, g.id])
  );

  const userItems = allEntries
    .map((entry) => {
      const extId = entry.gamePayload.external_id;
      const gameId = extId ? gameIdByExt.get(extId) : undefined;
      if (!gameId) return null;
      return {
        gameId,
        isOwned: entry.isOwned,
        wantToPlay: entry.wantToPlay,
        isFavorite: entry.isFavorite,
      };
    })
    .filter(
      (
        item
      ): item is {
        gameId: string;
        isOwned: boolean;
        wantToPlay: boolean;
        isFavorite: boolean;
      } => item !== null
    );

  try {
    const importedCount = await mergeGamesIntoUserLudoteca(user.id, userItems);

    await supabase
      .from("user_ludopedia_connections")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("user_id", user.id);

    revalidatePath("/meu-perfil");
    revalidatePath("/");

    return {
      success: true,
      data: {
        importedCount,
        createdGamesCount: upsertedGames.length,
        skippedCount: 0,
      },
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Erro ao atualizar sua ludoteca com os jogos da Ludopedia.",
    };
  }
}

export async function disconnectLudopediaAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado.",
    };
  }

  const { error } = await supabase
    .from("user_ludopedia_connections")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error: "Não foi possível desconectar a conta da Ludopedia.",
    };
  }

  revalidatePath("/meu-perfil");
  return { success: true };
}
