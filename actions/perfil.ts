"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  DAY_PERIODS_PT,
  HOBBY_TIME_OPTIONS,
  isValidManausNeighborhood,
  normalizeNeighborhood,
  WEEKDAYS_PT,
} from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, Game, Profile, UserGame } from "@/types/database";

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

const updateProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(
      USERNAME_REGEX,
      "O apelido deve ter de 3 a 24 caracteres (apenas letras, números e _)."
    )
    .optional(),
  full_name: z
    .string()
    .trim()
    .max(100, "O nome completo deve ter no máximo 100 caracteres.")
    .refine(
      (value) => value.length === 0 || value.length >= 2,
      "O nome completo deve ter pelo menos 2 caracteres."
    ),
  neighborhood: z
    .string()
    .trim()
    .refine(
      (val) => isValidManausNeighborhood(val),
      "Selecione um bairro válido de Manaus."
    ),
  bio: z
    .string()
    .trim()
    .max(500, "A bio deve ter no máximo 500 caracteres.")
    .nullable()
    .optional(),
  boardgame_story: z
    .string()
    .trim()
    .max(
      1500,
      "A história com os jogos deve ter no máximo 1500 caracteres."
    )
    .nullable()
    .optional(),
  hobby_time: z
    .string()
    .trim()
    .refine(
      (val) =>
        val.length === 0 ||
        (HOBBY_TIME_OPTIONS as readonly string[]).includes(val),
      "Selecione um tempo de hobby válido."
    )
    .nullable()
    .optional(),
  favorite_mechanics: z
    .array(z.string().trim().min(1))
    .max(20, "Selecione no máximo 20 mecânicas favoritas."),
  favorite_styles: z
    .array(z.string().trim().min(1))
    .max(15, "Selecione no máximo 15 estilos favoritos."),
  availability_days: z
    .array(
      z.enum(WEEKDAYS_PT, {
        error: "Dia da semana inválido.",
      })
    )
    .max(7)
    .optional(),
  availability_periods: z
    .array(
      z.enum(DAY_PERIODS_PT, {
        error: "Turno inválido.",
      })
    )
    .max(4)
    .optional(),
  availability_notes: z
    .string()
    .trim()
    .max(250, "As observações de horário devem ter no máximo 250 caracteres.")
    .nullable()
    .optional(),
  avatar_url: z
    .string()
    .trim()
    .url("URL de avatar inválida.")
    .nullable()
    .optional()
    .or(z.literal("")),
  avatar_preset: z
    .string()
    .trim()
    .max(60)
    .nullable()
    .optional()
    .or(z.literal("")),
  default_address: z
    .string()
    .trim()
    .max(300, "O endereço salvo deve ter no máximo 300 caracteres.")
    .nullable()
    .optional(),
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

function isMissingColumnError(
  error: { code?: string | null; message?: string | null } | null
): boolean {
  if (!error) return false;
  const code = (error.code ?? "").toUpperCase();
  const message = (error.message ?? "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    message.includes("schema cache") ||
    (message.includes("column") && message.includes("does not exist"))
  );
}

export async function updateProfileAction(input: {
  username?: string;
  full_name: string;
  neighborhood: string;
  bio?: string | null;
  boardgame_story?: string | null;
  hobby_time?: string | null;
  favorite_mechanics: string[];
  favorite_styles: string[];
  availability_days?: string[];
  availability_periods?: string[];
  availability_notes?: string | null;
  avatar_url?: string | null;
  avatar_preset?: string | null;
  default_address?: string | null;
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

  const cleanUsername = parsed.data.username
    ? parsed.data.username.trim().toLowerCase()
    : undefined;

  if (cleanUsername) {
    const { data: existingUsername } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", cleanUsername)
      .neq("id", user.id)
      .maybeSingle();

    if (existingUsername) {
      return {
        success: false,
        error: "Este apelido (@username) já está em uso. Escolha outro.",
      };
    }
  }

  const { data: previousProfile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  const cleanFullName = parsed.data.full_name.trim() || null;
  const cleanNeighborhood = normalizeNeighborhood(parsed.data.neighborhood);
  const cleanBio = parsed.data.bio?.trim() || null;
  const cleanStory = parsed.data.boardgame_story?.trim() || null;
  const cleanHobbyTime = parsed.data.hobby_time?.trim() || null;
  const cleanAvailabilityNotes = parsed.data.availability_notes?.trim() || null;
  const cleanAvatar =
    parsed.data.avatar_url && parsed.data.avatar_url.trim().length > 0
      ? parsed.data.avatar_url.trim()
      : null;
  const cleanAvatarPreset =
    !cleanAvatar &&
    parsed.data.avatar_preset &&
    parsed.data.avatar_preset.trim().length > 0
      ? parsed.data.avatar_preset.trim()
      : null;

  const basePayload = {
    ...(cleanUsername ? { username: cleanUsername } : {}),
    full_name: cleanFullName,
    neighborhood: cleanNeighborhood,
    bio: cleanBio,
    favorite_mechanics: parsed.data.favorite_mechanics,
    favorite_styles: parsed.data.favorite_styles,
    avatar_url: cleanAvatar,
  };

  const fullPayload = {
    ...basePayload,
    boardgame_story: cleanStory,
    hobby_time: cleanHobbyTime,
    availability_days: parsed.data.availability_days ?? [],
    availability_periods: parsed.data.availability_periods ?? [],
    availability_notes: cleanAvailabilityNotes,
    avatar_preset: cleanAvatarPreset,
  };

  let { data, error } = await supabase
    .from("profiles")
    .update(fullPayload)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error && isMissingColumnError(error)) {
    const fallbackRes = await supabase
      .from("profiles")
      .update(basePayload)
      .eq("id", user.id)
      .select("*")
      .single();
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error || !data) {
    if (error?.code === "23505") {
      return {
        success: false,
        error: "Este apelido (@username) já está em uso. Escolha outro.",
      };
    }
    return {
      success: false,
      error:
        error?.message ?? "Não foi possível salvar as alterações do perfil.",
    };
  }

  // Salvar endereço privado opcional (apenas para criação rápida de mesas)
  const cleanDefaultAddress = parsed.data.default_address?.trim() || null;
  try {
    await supabase.from("profile_private_data").upsert(
      {
        user_id: user.id,
        default_address: cleanDefaultAddress,
      },
      { onConflict: "user_id" }
    );
  } catch {
    // Falha silenciosa caso a migration 0002 ainda não tenha sido aplicada
  }

  revalidatePath("/meu-perfil");
  if (previousProfile?.username && previousProfile.username !== data.username) {
    revalidatePath(`/perfil/${previousProfile.username}`);
  }
  revalidatePath(`/perfil/${data.username}`);
  revalidatePath("/mesas/nova");
  revalidatePath("/", "layout");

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
