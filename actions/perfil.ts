"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MANAUS_NEIGHBORHOODS } from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, Game, Profile, UserGame } from "@/types/database";

const updateProfileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .max(100, "O nome completo deve ter no máximo 100 caracteres.")
    .refine(
      (value) => value.length === 0 || value.length >= 2,
      "O nome completo deve ter pelo menos 2 caracteres."
    ),
  neighborhood: z.enum(MANAUS_NEIGHBORHOODS, {
    error: "Selecione um bairro válido de Manaus.",
  }),
  bio: z
    .string()
    .trim()
    .max(500, "A bio deve ter no máximo 500 caracteres.")
    .nullable()
    .optional(),
  favorite_mechanics: z
    .array(z.string().trim().min(1))
    .max(20, "Selecione no máximo 20 mecânicas favoritas."),
  favorite_styles: z
    .array(z.string().trim().min(1))
    .max(15, "Selecione no máximo 15 estilos favoritos."),
  avatar_url: z
    .string()
    .trim()
    .url("URL de avatar inválida.")
    .nullable()
    .optional()
    .or(z.literal("")),
});

const addGameSchema = z.object({
  gameId: z.string().uuid("Identificador de jogo inválido."),
  flag: z.enum(["owned", "want_to_play", "favorite"], {
    error: "Selecione uma categoria válida da ludoteca.",
  }),
});

const toggleFlagSchema = z.object({
  userGameId: z.string().uuid("Identificador de item inválido."),
  field: z.enum(["is_owned", "want_to_play", "is_favorite"], {
    error: "Campo de marcação inválido.",
  }),
  value: z.boolean(),
});

const removeUserGameSchema = z.object({
  userGameId: z.string().uuid("Identificador de item inválido."),
});

export interface UserGameActionPayload extends UserGame {
  game: Game | null;
}

export async function updateProfileAction(input: {
  full_name: string;
  neighborhood: string;
  bio?: string | null;
  favorite_mechanics: string[];
  favorite_styles: string[];
  avatar_url?: string | null;
}): Promise<ActionResult<Profile>> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para atualizar o perfil.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para atualizar seu perfil.",
    };
  }

  const cleanFullName = parsed.data.full_name.trim() || null;
  const cleanBio = parsed.data.bio?.trim() || null;
  const cleanAvatar =
    parsed.data.avatar_url && parsed.data.avatar_url.trim().length > 0
      ? parsed.data.avatar_url.trim()
      : null;

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: cleanFullName,
      neighborhood: parsed.data.neighborhood,
      bio: cleanBio,
      favorite_mechanics: parsed.data.favorite_mechanics,
      favorite_styles: parsed.data.favorite_styles,
      avatar_url: cleanAvatar,
    })
    .eq("id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error:
        error?.message ?? "Não foi possível salvar as alterações do perfil.",
    };
  }

  revalidatePath("/meu-perfil");
  revalidatePath(`/perfil/${data.username}`);
  revalidatePath("/");

  return { success: true, data };
}

export async function addGameToLudotecaAction(input: {
  gameId: string;
  flag: "owned" | "want_to_play" | "favorite";
}): Promise<ActionResult<UserGameActionPayload>> {
  const parsed = addGameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Não foi possível adicionar o jogo à ludoteca.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Faça login para gerenciar sua ludoteca.",
    };
  }

  const { gameId, flag } = parsed.data;

  const { data: existing, error: fetchError } = await supabase
    .from("user_games")
    .select("*")
    .eq("user_id", user.id)
    .eq("game_id", gameId)
    .maybeSingle();

  if (fetchError) {
    return {
      success: false,
      error: "Erro ao verificar a ludoteca atual.",
    };
  }

  let savedId: string;

  if (existing) {
    const patch: {
      is_owned?: boolean;
      want_to_play?: boolean;
      is_favorite?: boolean;
    } = {};

    if (flag === "owned") patch.is_owned = true;
    if (flag === "want_to_play") patch.want_to_play = true;
    if (flag === "favorite") patch.is_favorite = true;

    const { data: updated, error: updateError } = await supabase
      .from("user_games")
      .update(patch)
      .eq("id", existing.id)
      .eq("user_id", user.id)
      .select("id")
      .single();

    if (updateError || !updated) {
      return {
        success: false,
        error: updateError?.message ?? "Erro ao atualizar jogo na ludoteca.",
      };
    }

    savedId = updated.id;
  } else {
    const { data: inserted, error: insertError } = await supabase
      .from("user_games")
      .insert({
        user_id: user.id,
        game_id: gameId,
        is_owned: flag === "owned",
        want_to_play: flag === "want_to_play",
        is_favorite: flag === "favorite",
      })
      .select("id")
      .single();

    if (insertError || !inserted) {
      return {
        success: false,
        error: insertError?.message ?? "Erro ao adicionar jogo na ludoteca.",
      };
    }

    savedId = inserted.id;
  }

  const { data: fullRow, error: joinError } = await supabase
    .from("user_games")
    .select("*, game:games(*)")
    .eq("id", savedId)
    .single();

  if (joinError || !fullRow) {
    return {
      success: false,
      error: "Jogo salvo, mas não foi possível recarregar os detalhes.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  revalidatePath("/meu-perfil");
  if (profile?.username) {
    revalidatePath(`/perfil/${profile.username}`);
  }

  return {
    success: true,
    data: fullRow as UserGameActionPayload,
  };
}

export async function toggleUserGameFlagAction(input: {
  userGameId: string;
  field: "is_owned" | "want_to_play" | "is_favorite";
  value: boolean;
}): Promise<ActionResult<UserGame>> {
  const parsed = toggleFlagSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parâmetros inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Faça login para atualizar sua ludoteca.",
    };
  }

  const { userGameId, field, value } = parsed.data;
  const patch =
    field === "is_owned"
      ? { is_owned: value }
      : field === "want_to_play"
        ? { want_to_play: value }
        : { is_favorite: value };

  const { data, error } = await supabase
    .from("user_games")
    .update(patch)
    .eq("id", userGameId)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (error || !data) {
    return {
      success: false,
      error:
        error?.message ??
        "Não foi possível atualizar a marcação deste jogo na sua ludoteca.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  revalidatePath("/meu-perfil");
  if (profile?.username) {
    revalidatePath(`/perfil/${profile.username}`);
  }

  return { success: true, data };
}

export async function removeUserGameAction(
  userGameId: string
): Promise<ActionResult<{ removed: boolean; message: string }>> {
  const parsed = removeUserGameSchema.safeParse({ userGameId });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Item inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Faça login para gerenciar sua ludoteca.",
    };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("user_games")
    .select("id, listing_type")
    .eq("id", parsed.data.userGameId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return {
      success: false,
      error: "Item não encontrado na sua ludoteca.",
    };
  }

  let resultPayload: { removed: boolean; message: string };

  if (existing.listing_type === "none") {
    const { error: deleteError } = await supabase
      .from("user_games")
      .delete()
      .eq("id", existing.id)
      .eq("user_id", user.id);

    if (deleteError) {
      return {
        success: false,
        error:
          deleteError.message ?? "Não foi possível remover o jogo da ludoteca.",
      };
    }

    resultPayload = {
      removed: true,
      message: "Jogo removido da sua ludoteca.",
    };
  } else {
    const { error: resetError } = await supabase
      .from("user_games")
      .update({
        is_owned: false,
        want_to_play: false,
        is_favorite: false,
      })
      .eq("id", existing.id)
      .eq("user_id", user.id);

    if (resetError) {
      return {
        success: false,
        error:
          resetError.message ??
          "Não foi possível desmarcar o jogo da ludoteca.",
      };
    }

    resultPayload = {
      removed: false,
      message:
        "Marcações da ludoteca removidas. O item foi mantido porque possui um anúncio ativo no Bazar.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  revalidatePath("/meu-perfil");
  if (profile?.username) {
    revalidatePath(`/perfil/${profile.username}`);
  }

  return { success: true, data: resultPayload };
}
