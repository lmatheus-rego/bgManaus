"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formatBRL, GAME_CONDITIONS } from "@/lib/constants/manaus";
import {
  broadcastSiteNotification,
  createUserNotification,
} from "@/lib/email/notifications";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, Message, UserGame } from "@/types/database";

const upsertListingSchema = z
  .object({
    gameId: z.string().uuid("Selecione um jogo válido."),
    listingType: z.enum(["sale", "trade", "both"], {
      message: "Selecione o tipo de anúncio (Venda, Troca ou Ambos).",
    }),
    price: z
      .number({ message: "Informe um preço válido." })
      .min(0, "O preço não pode ser negativo.")
      .max(50000, "O preço máximo permitido é R$ 50.000,00.")
      .nullable()
      .optional(),
    condition: z.enum(GAME_CONDITIONS, {
      message: "Selecione o estado de conservação do jogo.",
    }),
    description: z
      .string()
      .trim()
      .max(1000, "A descrição deve ter no máximo 1000 caracteres.")
      .nullable()
      .optional(),
    photos: z
      .array(z.string().url("URL de foto inválida."))
      .max(4, "Você pode enviar no máximo 4 fotos por anúncio.")
      .optional()
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (
      (data.listingType === "sale" || data.listingType === "both") &&
      (data.price === null || data.price === undefined || data.price <= 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Informe o valor em R$ para anúncios com opção de venda.",
      });
    }
  });

export interface UpsertListingInput {
  gameId: string;
  listingType: "sale" | "trade" | "both";
  price: number | null;
  condition: string;
  description?: string | null;
  photos?: string[];
}

export async function upsertListingAction(
  input: UpsertListingInput
): Promise<ActionResult<UserGame>> {
  const parsed = upsertListingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para publicar o anúncio.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para anunciar um jogo.",
    };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("user_games")
    .select("id, is_favorite, want_to_play, listing_type")
    .eq("user_id", user.id)
    .eq("game_id", parsed.data.gameId)
    .maybeSingle();

  if (fetchError) {
    return {
      success: false,
      error: "Não foi possível verificar sua ludoteca. Tente novamente.",
    };
  }

  const normalizedPrice =
    parsed.data.listingType === "trade" ? null : (parsed.data.price ?? null);
  const normalizedDescription = parsed.data.description?.trim() || null;

  const { data, error } = await supabase
    .from("user_games")
    .upsert(
      {
        user_id: user.id,
        game_id: parsed.data.gameId,
        is_owned: true,
        is_favorite: existing?.is_favorite ?? false,
        want_to_play: existing?.want_to_play ?? false,
        listing_type: parsed.data.listingType,
        price: normalizedPrice,
        condition: parsed.data.condition,
        description: normalizedDescription,
        photos: parsed.data.photos,
      },
      { onConflict: "user_id,game_id" }
    )
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível salvar o anúncio no bazar.",
    };
  }

  const isNewListing = !existing || existing.listing_type === "none";

  if (isNewListing) {
    const [{ data: gameRow }, { data: sellerProfile }] = await Promise.all([
      supabase
        .from("games")
        .select("title")
        .eq("id", parsed.data.gameId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name, username")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    const gameTitle = gameRow?.title ?? "Jogo de Tabuleiro";
    const sellerName = sellerProfile?.username
      ? `@${sellerProfile.username}`
      : "Um jogador";
    const priceLabel =
      parsed.data.listingType === "trade"
        ? "para troca"
        : formatBRL(normalizedPrice);

    await broadcastSiteNotification({
      excludeUserId: user.id,
      type: "new_bazar_item",
      title: `Novo item no Bazar: ${gameTitle}`,
      body: `${sellerName} anunciou ${gameTitle} (${priceLabel}) no Bazar Manauara.`,
      link: "/bazar",
    });
  }

  revalidatePath("/bazar");
  revalidatePath("/meu-perfil");
  revalidatePath("/");

  return { success: true, data };
}

const removeListingSchema = z.object({
  userGameId: z.string().uuid("Identificador do anúncio inválido."),
});

export async function removeListingAction(
  userGameId: string
): Promise<ActionResult> {
  const parsed = removeListingSchema.safeParse({ userGameId });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Anúncio inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para encerrar um anúncio.",
    };
  }

  const { data, error } = await supabase
    .from("user_games")
    .update({
      listing_type: "none",
      price: null,
      description: null,
      photos: [],
    })
    .eq("id", parsed.data.userGameId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      success: false,
      error: "Não foi possível encerrar o anúncio. Tente novamente.",
    };
  }

  if (!data) {
    return {
      success: false,
      error: "Anúncio não encontrado ou você não tem permissão para removê-lo.",
    };
  }

  revalidatePath("/bazar");
  revalidatePath("/meu-perfil");
  revalidatePath("/mensagens");
  revalidatePath("/");

  return { success: true };
}

const sendPrivateMessageSchema = z.object({
  recipientId: z.string().uuid("Destinatário inválido."),
  userGameId: z.string().uuid("Anúncio inválido.").nullable().optional(),
  content: z
    .string()
    .trim()
    .min(1, "Digite uma mensagem antes de enviar.")
    .max(2000, "A mensagem deve ter no máximo 2000 caracteres."),
});

export interface SendPrivateMessageInput {
  recipientId: string;
  userGameId?: string | null;
  content: string;
}

export async function sendPrivateMessageAction(
  input: SendPrivateMessageInput
): Promise<ActionResult<Message>> {
  const parsed = sendPrivateMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Dados da mensagem inválidos.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para enviar mensagens.",
    };
  }

  if (parsed.data.recipientId === user.id) {
    return {
      success: false,
      error: "Você não pode enviar mensagens para si mesmo.",
    };
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      sender_id: user.id,
      recipient_id: parsed.data.recipientId,
      table_id: null,
      user_game_id: parsed.data.userGameId ?? null,
      content: parsed.data.content,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível enviar a mensagem.",
    };
  }

  const { data: senderProfile } = await supabase
    .from("profiles")
    .select("username, full_name")
    .eq("id", user.id)
    .maybeSingle();

  let gameTitle: string | null = null;
  if (parsed.data.userGameId) {
    const { data: listingData } = await supabase
      .from("user_games")
      .select("game:games(title)")
      .eq("id", parsed.data.userGameId)
      .maybeSingle();
    const gameJoin = listingData?.game as { title?: string } | null | undefined;
    gameTitle = gameJoin?.title ?? null;
  }

  const senderName = senderProfile?.username
    ? `@${senderProfile.username}`
    : "Um jogador";
  const preview =
    parsed.data.content.length > 110
      ? `${parsed.data.content.slice(0, 107)}...`
      : parsed.data.content;
  const targetLink = parsed.data.userGameId
    ? `/mensagens?user=${user.id}&listing=${parsed.data.userGameId}`
    : `/mensagens?user=${user.id}`;

  await createUserNotification({
    userId: parsed.data.recipientId,
    type: "bazar_message",
    title: gameTitle
      ? `Nova mensagem sobre "${gameTitle}"`
      : `Nova mensagem de ${senderName} no Bazar`,
    body: `${senderName}: "${preview}"`,
    link: targetLink,
    emailSubject: gameTitle
      ? `Mensagem no Bazar sobre ${gameTitle}`
      : `Nova mensagem no Bazar de ${senderName}`,
    emailCtaLabel: "Responder mensagem",
  });

  revalidatePath("/mensagens");

  return { success: true, data };
}
