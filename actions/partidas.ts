"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isValidManausNeighborhood,
  normalizeNeighborhood,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types/database";

const sessionPlayerSchema = z.object({
  userId: z.string().uuid("Jogador inválido.").nullable().optional(),
  playerName: z
    .string()
    .trim()
    .min(1, "Informe o nome de cada jogador da partida.")
    .max(80, "Nome do jogador muito longo."),
  score: z
    .number({ message: "Pontuação inválida." })
    .min(-999999, "Pontuação fora do intervalo.")
    .max(999999, "Pontuação fora do intervalo.")
    .nullable()
    .optional(),
  isWinner: z.boolean().default(false),
  isNewPlayer: z.boolean().default(false),
});

const recordPlaySessionSchema = z.object({
  gameId: z.string().uuid("Selecione um jogo válido."),
  tableId: z.string().uuid("Mesa inválida.").nullable().optional(),
  playedAt: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(new Date(val).getTime()), {
      message: "Data da partida inválida.",
    }),
  startedAt: z.string().trim().nullable().optional(),
  endedAt: z.string().trim().nullable().optional(),
  durationSeconds: z
    .number({ message: "Duração inválida." })
    .int("A duração deve ser um número inteiro de segundos.")
    .min(0, "A duração não pode ser negativa.")
    .max(259200, "A duração máxima permitida é de 72 horas."),
  neighborhood: z
    .string()
    .trim()
    .max(80)
    .refine(
      (val) => !val || isValidManausNeighborhood(val),
      "Selecione um bairro válido de Manaus."
    )
    .nullable()
    .optional(),
  locationName: z
    .string()
    .trim()
    .max(120, "O nome do local deve ter no máximo 120 caracteres.")
    .nullable()
    .optional(),
  isCooperative: z.boolean().default(false),
  coopWon: z.boolean().nullable().optional(),
  rating: z
    .number()
    .int()
    .min(1, "A nota deve ser de 1 a 5 estrelas.")
    .max(5, "A nota deve ser de 1 a 5 estrelas.")
    .nullable()
    .optional(),
  notes: z
    .string()
    .trim()
    .max(1500, "As observações devem ter no máximo 1500 caracteres.")
    .nullable()
    .optional(),
  isPublic: z.boolean().default(true),
  players: z
    .array(sessionPlayerSchema)
    .min(1, "Adicione pelo menos 1 jogador na partida.")
    .max(20, "Máximo de 20 jogadores por partida."),
});

export interface RecordPlaySessionInput {
  gameId: string;
  tableId?: string | null;
  playedAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
  durationSeconds: number;
  neighborhood?: string | null;
  locationName?: string | null;
  isCooperative: boolean;
  coopWon?: boolean | null;
  rating?: number | null;
  notes?: string | null;
  isPublic?: boolean;
  players: Array<{
    userId?: string | null;
    playerName: string;
    score?: number | null;
    isWinner: boolean;
    isNewPlayer: boolean;
  }>;
}

export async function recordPlaySessionAction(
  input: RecordPlaySessionInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = recordPlaySessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos ao registrar a partida.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para registrar partidas.",
    };
  }

  const cleanNeighborhood = parsed.data.neighborhood?.trim()
    ? normalizeNeighborhood(parsed.data.neighborhood)
    : null;

  const { data: createdSession, error: insertError } = await supabase
    .from("play_sessions")
    .insert({
      recorded_by: user.id,
      game_id: parsed.data.gameId,
      table_id: parsed.data.tableId ?? null,
      played_at: new Date(parsed.data.playedAt).toISOString(),
      started_at: parsed.data.startedAt
        ? new Date(parsed.data.startedAt).toISOString()
        : null,
      ended_at: parsed.data.endedAt
        ? new Date(parsed.data.endedAt).toISOString()
        : null,
      duration_seconds: parsed.data.durationSeconds,
      neighborhood: cleanNeighborhood,
      location_name: parsed.data.locationName?.trim() || null,
      is_cooperative: parsed.data.isCooperative,
      coop_won: parsed.data.isCooperative
        ? (parsed.data.coopWon ?? true)
        : null,
      rating: parsed.data.rating ?? null,
      notes: parsed.data.notes?.trim() || null,
      is_public: parsed.data.isPublic,
    })
    .select("id")
    .single();

  if (insertError || !createdSession) {
    return {
      success: false,
      error:
        insertError?.message ??
        "Não foi possível salvar a partida. Verifique se a migration 0007 foi aplicada.",
    };
  }

  const playersPayload = parsed.data.players.map((p) => ({
    session_id: createdSession.id,
    user_id: p.userId ?? null,
    player_name: p.playerName.trim(),
    score: p.score ?? null,
    is_winner: parsed.data.isCooperative
      ? Boolean(parsed.data.coopWon)
      : Boolean(p.isWinner),
    is_new_player: Boolean(p.isNewPlayer),
  }));

  const { error: playersError } = await supabase
    .from("play_session_players")
    .insert(playersPayload);

  if (playersError) {
    await supabase.from("play_sessions").delete().eq("id", createdSession.id);
    return {
      success: false,
      error: "Não foi possível salvar os jogadores da partida.",
    };
  }

  revalidatePath("/partidas");
  revalidatePath("/meu-perfil");
  revalidatePath("/");
  if (parsed.data.tableId) {
    revalidatePath(`/mesas/${parsed.data.tableId}`);
  }

  return { success: true, data: { id: createdSession.id } };
}

const deleteSessionSchema = z.object({
  sessionId: z.string().uuid("Partida inválida."),
});

export async function deletePlaySessionAction(
  sessionId: string
): Promise<ActionResult> {
  const parsed = deleteSessionSchema.safeParse({ sessionId });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Partida inválida.",
    };
  }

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
    .from("play_sessions")
    .delete()
    .eq("id", parsed.data.sessionId)
    .eq("recorded_by", user.id);

  if (error) {
    return {
      success: false,
      error: "Não foi possível excluir a partida.",
    };
  }

  revalidatePath("/partidas");
  revalidatePath("/meu-perfil");
  revalidatePath("/");

  return { success: true };
}
