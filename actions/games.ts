"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, Game } from "@/types/database";

const manualGameSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "O nome do jogo deve ter pelo menos 2 caracteres.")
    .max(120, "O nome do jogo deve ter no máximo 120 caracteres."),
  originalTitle: z.string().trim().max(120).optional(),
  coverUrl: z
    .string()
    .trim()
    .url("Informe uma URL de imagem válida.")
    .optional()
    .or(z.literal("")),
  weight: z
    .number()
    .min(1, "O peso mínimo é 1.0.")
    .max(5, "O peso máximo é 5.0.")
    .nullable()
    .optional(),
  playtimeMinutes: z
    .number()
    .int()
    .min(5, "Duração mínima de 5 minutos.")
    .max(1440, "Duração máxima de 1440 minutos.")
    .nullable()
    .optional(),
  minPlayers: z
    .number()
    .int()
    .min(1, "Mínimo de 1 jogador.")
    .max(99)
    .nullable()
    .optional(),
  maxPlayers: z
    .number()
    .int()
    .min(1, "Máximo de jogadores deve ser positivo.")
    .max(99)
    .nullable()
    .optional(),
  mechanics: z.array(z.string().trim().min(1)).optional(),
});

export async function createManualGameAction(input: {
  title: string;
  originalTitle?: string;
  coverUrl?: string;
  weight?: number | null;
  playtimeMinutes?: number | null;
  minPlayers?: number | null;
  maxPlayers?: number | null;
  mechanics?: string[];
}): Promise<ActionResult<Game>> {
  const parsed = manualGameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para cadastrar o jogo.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para cadastrar um jogo.",
    };
  }

  const minP = parsed.data.minPlayers ?? null;
  const maxP = parsed.data.maxPlayers ?? null;
  if (minP !== null && maxP !== null && maxP < minP) {
    return {
      success: false,
      error: "O máximo de jogadores não pode ser menor que o mínimo.",
    };
  }

  const { data, error } = await supabase
    .from("games")
    .insert({
      external_id: `manual:${crypto.randomUUID()}`,
      source: "manual",
      title: parsed.data.title,
      original_title: parsed.data.originalTitle || null,
      cover_url: parsed.data.coverUrl || null,
      weight: parsed.data.weight ?? null,
      playtime_minutes: parsed.data.playtimeMinutes ?? null,
      min_players: minP,
      max_players: maxP,
      mechanics: parsed.data.mechanics ?? [],
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível salvar o jogo no catálogo.",
    };
  }

  revalidatePath("/mesas");
  revalidatePath("/bazar");
  revalidatePath("/meu-perfil");
  return { success: true, data };
}
