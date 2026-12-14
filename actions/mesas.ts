"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  GAME_TABLE_BASE_COLUMNS,
  GAME_TABLE_SAFE_COLUMNS,
  getNeighborhoodCoords,
  isTableLocationTbd,
  isValidManausNeighborhood,
  normalizeNeighborhood,
  TABLE_DATE_TBD_SENTINEL,
  TABLE_LOCATION_TBD,
} from "@/lib/constants/manaus";
import {
  broadcastSiteNotification,
  createUserNotification,
} from "@/lib/email/notifications";
import { createClient } from "@/lib/supabase/server";
import type {
  ActionResult,
  AddressVisibility,
  Message,
  ParticipantStatus,
  TableCategory,
  TableDifficulty,
  TableStatus,
} from "@/types/database";

function isMissingColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("schema cache") ||
    (msg.includes("column") &&
      (msg.includes("does not exist") || msg.includes("could not find")))
  );
}

const createTableSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "O título da mesa deve ter pelo menos 3 caracteres.")
      .max(120, "O título da mesa deve ter no máximo 120 caracteres."),
    description: z
      .string()
      .trim()
      .max(2000, "A descrição deve ter no máximo 2000 caracteres.")
      .optional(),
    scheduledAt: z.string().trim().nullable().optional(),
    dateTbd: z.boolean().optional().default(false),
    estimatedDurationMinutes: z
      .number()
      .int("A duração estimada deve ser um número inteiro de minutos.")
      .min(15, "A duração mínima estimada é de 15 minutos.")
      .max(1440, "A duração máxima estimada é de 1440 minutos.")
      .nullable()
      .optional(),
    maxPlayers: z
      .number()
      .int("O número de vagas deve ser inteiro.")
      .min(2, "A mesa precisa ter no mínimo 2 vagas (incluindo o anfitrião).")
      .max(30, "O máximo permitido é de 30 vagas por mesa."),
    difficulty: z.enum(["light", "medium", "heavy"], {
      message: "Selecione uma dificuldade válida.",
    }),
    category: z
      .enum(["boardgame", "rpg", "both"], {
        message: "Selecione um tipo válido de mesa.",
      })
      .optional()
      .default("boardgame"),
    decideOnSpot: z.boolean().optional().default(false),
    locationTbd: z.boolean().optional().default(false),
    neighborhood: z.string().trim().optional().default(""),
    addressVisibility: z
      .enum(["public", "approved", "neighborhood_only"], {
        message: "Selecione uma opção válida de privacidade do endereço.",
      })
      .default("approved"),
    fullAddress: z
      .string()
      .trim()
      .max(300, "O endereço deve ter no máximo 300 caracteres.")
      .optional()
      .nullable(),
    gameIds: z
      .array(z.string().uuid("Identificador de jogo inválido."))
      .optional()
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (!data.dateTbd) {
      const rawDate = (data.scheduledAt ?? "").trim();
      const parsedMs = rawDate ? new Date(rawDate).getTime() : Number.NaN;
      if (!rawDate || Number.isNaN(parsedMs)) {
        ctx.addIssue({
          code: "custom",
          path: ["scheduledAt"],
          message:
            "Informe a data e o horário da mesa ou marque 'Data a definir'.",
        });
      } else if (parsedMs <= Date.now() - 60_000) {
        ctx.addIssue({
          code: "custom",
          path: ["scheduledAt"],
          message: "Escolha uma data e horário futuros para a mesa.",
        });
      }
    }

    if (!data.locationTbd) {
      if (!isValidManausNeighborhood(data.neighborhood)) {
        ctx.addIssue({
          code: "custom",
          path: ["neighborhood"],
          message:
            "Selecione um bairro válido de Manaus ou marque 'Local / Endereço a definir'.",
        });
      }

      if (data.addressVisibility !== "neighborhood_only") {
        const address = (data.fullAddress ?? "").trim();
        if (address.length < 5) {
          ctx.addIssue({
            code: "custom",
            path: ["fullAddress"],
            message:
              "Informe o endereço completo da mesa (mínimo 5 caracteres) ou deixe o endereço em aberto.",
          });
        }
      }
    }
  });

const requestJoinSchema = z.object({
  tableId: z.string().uuid("Mesa inválida."),
  message: z
    .string()
    .trim()
    .max(300, "A mensagem deve ter no máximo 300 caracteres.")
    .optional(),
});

const updateParticipantSchema = z.object({
  tableId: z.string().uuid("Mesa inválida."),
  participantId: z.string().uuid("Participante inválido."),
  status: z.enum(["approved", "rejected"], {
    message: "Status de participação inválido.",
  }),
});

const updateTableStatusSchema = z.object({
  tableId: z.string().uuid("Mesa inválida."),
  status: z.enum(["open", "full", "cancelled", "finished"], {
    message: "Status da mesa inválido.",
  }),
});

const sendMessageSchema = z.object({
  tableId: z.string().uuid("Mesa inválida."),
  content: z
    .string()
    .trim()
    .min(1, "Digite uma mensagem antes de enviar.")
    .max(2000, "A mensagem deve ter no máximo 2000 caracteres."),
});

export interface CreateTableInput {
  title: string;
  description?: string;
  scheduledAt?: string | null;
  dateTbd?: boolean;
  estimatedDurationMinutes?: number | null;
  maxPlayers: number;
  difficulty: TableDifficulty;
  category?: TableCategory;
  decideOnSpot?: boolean;
  locationTbd?: boolean;
  neighborhood?: string;
  addressVisibility?: AddressVisibility;
  fullAddress?: string | null;
  gameIds?: string[];
}

export async function createTableAction(
  input: CreateTableInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = createTableSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para criar a mesa.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para criar uma mesa.",
    };
  }

  const uniqueGameIds = Array.from(new Set(parsed.data.gameIds));
  const isDateTbd = Boolean(parsed.data.dateTbd);
  const scheduledIso = isDateTbd
    ? null
    : new Date(parsed.data.scheduledAt as string).toISOString();
  const sentinelIso = isDateTbd
    ? TABLE_DATE_TBD_SENTINEL
    : (scheduledIso as string);
  const isLocationTbd =
    Boolean(parsed.data.locationTbd) ||
    isTableLocationTbd(parsed.data.neighborhood);
  const normalizedNeighborhood = isLocationTbd
    ? TABLE_LOCATION_TBD
    : normalizeNeighborhood(parsed.data.neighborhood);
  const coords = getNeighborhoodCoords(normalizedNeighborhood);
  const addressVisibility: AddressVisibility = isLocationTbd
    ? "neighborhood_only"
    : parsed.data.addressVisibility;
  const trimmedAddress = isLocationTbd
    ? ""
    : (parsed.data.fullAddress ?? "").trim();
  const fullAddressToSave =
    isLocationTbd || addressVisibility === "neighborhood_only"
      ? trimmedAddress || null
      : trimmedAddress;
  const publicAddressToSave =
    !isLocationTbd && addressVisibility === "public" ? trimmedAddress : null;

  const basePayload = {
    host_id: user.id,
    title: parsed.data.title,
    description: parsed.data.description || null,
    scheduled_at: sentinelIso,
    estimated_duration_minutes: parsed.data.estimatedDurationMinutes ?? null,
    max_players: parsed.data.maxPlayers,
    difficulty: parsed.data.difficulty,
    neighborhood: normalizedNeighborhood,
    full_address: fullAddressToSave ?? TABLE_LOCATION_TBD,
    status: "open" as const,
  };

  const evolutionPayload = {
    ...basePayload,
    full_address: fullAddressToSave,
    address_visibility: addressVisibility,
    public_address: publicAddressToSave,
    latitude: coords.lat,
    longitude: coords.lng,
  };

  const fullLegacyPayload = {
    ...evolutionPayload,
    category: parsed.data.category,
    decide_on_spot: parsed.data.decideOnSpot || uniqueGameIds.length === 0,
  };

  const fullTbdPayload = {
    ...fullLegacyPayload,
    scheduled_at: scheduledIso,
    date_tbd: isDateTbd,
  };

  let createdTableId: string | null = null;
  let lastError: { code?: string; message?: string } | null = null;

  const attemptTbd = await supabase
    .from("game_tables")
    .insert(fullTbdPayload)
    .select(GAME_TABLE_SAFE_COLUMNS)
    .single();

  if (attemptTbd.data) {
    createdTableId = attemptTbd.data.id;
  } else {
    lastError = attemptTbd.error;

    // Fallback caso migration 0008 (date_tbd / scheduled_at nullable) ainda não tenha sido aplicada
    const attemptFull = await supabase
      .from("game_tables")
      .insert(fullLegacyPayload)
      .select(GAME_TABLE_SAFE_COLUMNS)
      .single();

    if (attemptFull.data) {
      createdTableId = attemptFull.data.id;
    } else {
      lastError = attemptFull.error;

      if (isMissingColumnError(attemptFull.error)) {
        const attemptEvolution = await supabase
          .from("game_tables")
          .insert(evolutionPayload)
          .select(GAME_TABLE_SAFE_COLUMNS)
          .single();

        if (attemptEvolution.data) {
          createdTableId = attemptEvolution.data.id;
        } else {
          lastError = attemptEvolution.error;

          if (isMissingColumnError(attemptEvolution.error)) {
            const attemptBase = await supabase
              .from("game_tables")
              .insert(basePayload)
              .select(GAME_TABLE_BASE_COLUMNS)
              .single();

            if (attemptBase.data) {
              createdTableId = attemptBase.data.id;
            } else {
              lastError = attemptBase.error;
            }
          }
        }
      }
    }
  }

  if (!createdTableId) {
    return {
      success: false,
      error:
        lastError?.message ?? "Não foi possível criar a mesa no momento.",
    };
  }

  if (uniqueGameIds.length > 0) {
    const tableGamesPayload = uniqueGameIds.map((gameId) => ({
      table_id: createdTableId,
      game_id: gameId,
    }));

    const { error: gamesError } = await supabase
      .from("table_games")
      .insert(tableGamesPayload);

    if (gamesError) {
      await supabase.from("game_tables").delete().eq("id", createdTableId);
      return {
        success: false,
        error: "Não foi possível vincular os jogos selecionados à mesa.",
      };
    }
  }

  const { data: hostProfile } = await supabase
    .from("profiles")
    .select("full_name, username")
    .eq("id", user.id)
    .maybeSingle();

  const hostName = hostProfile?.username
    ? `@${hostProfile.username}`
    : "Um jogador";

  const locationText = isLocationTbd
    ? "com local a definir"
    : `em ${normalizedNeighborhood}`;

  await broadcastSiteNotification({
    excludeUserId: user.id,
    type: "new_table",
    title: `Nova mesa aberta: ${parsed.data.title}`,
    body: `${hostName} abriu uma mesa ${locationText}${
      isDateTbd ? " (data a definir)" : ""
    } com ${parsed.data.maxPlayers} vagas.`,
    link: `/mesas/${createdTableId}`,
  });

  revalidatePath("/mesas");
  revalidatePath("/");

  return { success: true, data: { id: createdTableId } };
}

const updateTableSchema = z
  .object({
    tableId: z.string().uuid("Mesa inválida."),
    title: z
      .string()
      .trim()
      .min(3, "O título da mesa deve ter pelo menos 3 caracteres.")
      .max(120, "O título da mesa deve ter no máximo 120 caracteres."),
    description: z
      .string()
      .trim()
      .max(2000, "A descrição deve ter no máximo 2000 caracteres.")
      .optional(),
    scheduledAt: z.string().trim().nullable().optional(),
    dateTbd: z.boolean().optional().default(false),
    estimatedDurationMinutes: z
      .number()
      .int("A duração estimada deve ser um número inteiro de minutos.")
      .min(15, "A duração mínima estimada é de 15 minutos.")
      .max(1440, "A duração máxima estimada é de 1440 minutos.")
      .nullable()
      .optional(),
    maxPlayers: z
      .number()
      .int("O número de vagas deve ser inteiro.")
      .min(2, "A mesa precisa ter no mínimo 2 vagas (incluindo o anfitrião).")
      .max(30, "O máximo permitido é de 30 vagas por mesa."),
    difficulty: z.enum(["light", "medium", "heavy"], {
      message: "Selecione uma dificuldade válida.",
    }),
    category: z
      .enum(["boardgame", "rpg", "both"], {
        message: "Selecione um tipo válido de mesa.",
      })
      .optional()
      .default("boardgame"),
    decideOnSpot: z.boolean().optional().default(false),
    locationTbd: z.boolean().optional().default(false),
    neighborhood: z.string().trim().optional().default(""),
    addressVisibility: z
      .enum(["public", "approved", "neighborhood_only"], {
        message: "Selecione uma opção válida de privacidade do endereço.",
      })
      .default("approved"),
    fullAddress: z
      .string()
      .trim()
      .max(300, "O endereço deve ter no máximo 300 caracteres.")
      .optional()
      .nullable(),
    gameIds: z
      .array(z.string().uuid("Identificador de jogo inválido."))
      .optional()
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (!data.dateTbd) {
      const rawDate = (data.scheduledAt ?? "").trim();
      const parsedMs = rawDate ? new Date(rawDate).getTime() : Number.NaN;
      if (!rawDate || Number.isNaN(parsedMs)) {
        ctx.addIssue({
          code: "custom",
          path: ["scheduledAt"],
          message:
            "Informe a data e o horário da mesa ou marque 'Data a definir'.",
        });
      }
    }

    if (!data.locationTbd) {
      if (!isValidManausNeighborhood(data.neighborhood)) {
        ctx.addIssue({
          code: "custom",
          path: ["neighborhood"],
          message:
            "Selecione um bairro válido de Manaus ou marque 'Local / Endereço a definir'.",
        });
      }

      if (data.addressVisibility !== "neighborhood_only") {
        const address = (data.fullAddress ?? "").trim();
        if (address.length < 5) {
          ctx.addIssue({
            code: "custom",
            path: ["fullAddress"],
            message:
              "Informe o endereço completo da mesa (mínimo 5 caracteres) ou deixe o endereço em aberto.",
          });
        }
      }
    }
  });

export interface UpdateTableInput extends CreateTableInput {
  tableId: string;
}

export async function updateTableAction(
  input: UpdateTableInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateTableSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para atualizar a mesa.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para editar a mesa.",
    };
  }

  const [{ data: existingTable }, { count: approvedCount }] = await Promise.all([
    supabase
      .from("game_tables")
      .select(GAME_TABLE_BASE_COLUMNS)
      .eq("id", parsed.data.tableId)
      .maybeSingle(),
    supabase
      .from("table_participants")
      .select("id", { count: "exact", head: true })
      .eq("table_id", parsed.data.tableId)
      .eq("status", "approved"),
  ]);

  if (!existingTable) {
    return { success: false, error: "Mesa não encontrada." };
  }

  if (existingTable.host_id !== user.id) {
    return {
      success: false,
      error: "Apenas o anfitrião pode editar os dados desta mesa.",
    };
  }

  const occupiedSeats = (approvedCount ?? 0) + 1;
  if (parsed.data.maxPlayers < occupiedSeats) {
    return {
      success: false,
      error: `A mesa já possui ${occupiedSeats} participantes confirmados (incluindo você). Escolha pelo menos ${occupiedSeats} vagas.`,
    };
  }

  const uniqueGameIds = Array.from(new Set(parsed.data.gameIds));
  const isDateTbd = Boolean(parsed.data.dateTbd);
  const scheduledIso = isDateTbd
    ? null
    : new Date(parsed.data.scheduledAt as string).toISOString();
  const sentinelIso = isDateTbd
    ? TABLE_DATE_TBD_SENTINEL
    : (scheduledIso as string);

  const isLocationTbd =
    Boolean(parsed.data.locationTbd) ||
    isTableLocationTbd(parsed.data.neighborhood);
  const normalizedNeighborhood = isLocationTbd
    ? TABLE_LOCATION_TBD
    : normalizeNeighborhood(parsed.data.neighborhood);
  const coords = getNeighborhoodCoords(normalizedNeighborhood);
  const addressVisibility: AddressVisibility = isLocationTbd
    ? "neighborhood_only"
    : parsed.data.addressVisibility;
  const trimmedAddress = isLocationTbd
    ? ""
    : (parsed.data.fullAddress ?? "").trim();
  const fullAddressToSave =
    isLocationTbd || addressVisibility === "neighborhood_only"
      ? trimmedAddress || null
      : trimmedAddress;
  const publicAddressToSave =
    !isLocationTbd && addressVisibility === "public" ? trimmedAddress : null;
  const isDecideOnSpot =
    Boolean(parsed.data.decideOnSpot) || uniqueGameIds.length === 0;

  let nextStatus: TableStatus = existingTable.status;
  if (
    existingTable.status === "open" &&
    occupiedSeats >= parsed.data.maxPlayers
  ) {
    nextStatus = "full";
  } else if (
    existingTable.status === "full" &&
    occupiedSeats < parsed.data.maxPlayers
  ) {
    nextStatus = "open";
  }

  const basePayload = {
    title: parsed.data.title,
    description: parsed.data.description || null,
    scheduled_at: sentinelIso,
    estimated_duration_minutes: parsed.data.estimatedDurationMinutes ?? null,
    max_players: parsed.data.maxPlayers,
    difficulty: parsed.data.difficulty,
    neighborhood: normalizedNeighborhood,
    full_address: fullAddressToSave ?? TABLE_LOCATION_TBD,
    status: nextStatus,
  };

  const evolutionPayload = {
    ...basePayload,
    full_address: fullAddressToSave,
    address_visibility: addressVisibility,
    public_address: publicAddressToSave,
    latitude: coords.lat,
    longitude: coords.lng,
  };

  const fullLegacyPayload = {
    ...evolutionPayload,
    category: parsed.data.category,
    decide_on_spot: isDecideOnSpot,
  };

  const fullTbdPayload = {
    ...fullLegacyPayload,
    scheduled_at: scheduledIso,
    date_tbd: isDateTbd,
  };

  let updatedOk = false;
  let lastError: { code?: string; message?: string } | null = null;

  const attemptTbd = await supabase
    .from("game_tables")
    .update(fullTbdPayload)
    .eq("id", parsed.data.tableId);

  if (!attemptTbd.error) {
    updatedOk = true;
  } else {
    lastError = attemptTbd.error;
    const attemptLegacy = await supabase
      .from("game_tables")
      .update(fullLegacyPayload)
      .eq("id", parsed.data.tableId);

    if (!attemptLegacy.error) {
      updatedOk = true;
    } else {
      lastError = attemptLegacy.error;
      if (isMissingColumnError(attemptLegacy.error)) {
        const attemptEvolution = await supabase
          .from("game_tables")
          .update(evolutionPayload)
          .eq("id", parsed.data.tableId);

        if (!attemptEvolution.error) {
          updatedOk = true;
        } else {
          lastError = attemptEvolution.error;
          if (isMissingColumnError(attemptEvolution.error)) {
            const attemptBase = await supabase
              .from("game_tables")
              .update(basePayload)
              .eq("id", parsed.data.tableId);

            if (!attemptBase.error) {
              updatedOk = true;
            } else {
              lastError = attemptBase.error;
            }
          }
        }
      }
    }
  }

  if (!updatedOk) {
    return {
      success: false,
      error:
        lastError?.message ?? "Não foi possível atualizar os dados da mesa.",
    };
  }

  const { error: deleteGamesError } = await supabase
    .from("table_games")
    .delete()
    .eq("table_id", parsed.data.tableId);

  if (deleteGamesError) {
    return {
      success: false,
      error: "Mesa atualizada, mas houve erro ao sincronizar os jogos.",
    };
  }

  if (!isDecideOnSpot && uniqueGameIds.length > 0) {
    const { error: insertGamesError } = await supabase
      .from("table_games")
      .insert(
        uniqueGameIds.map((gameId) => ({
          table_id: parsed.data.tableId,
          game_id: gameId,
        }))
      );

    if (insertGamesError) {
      return {
        success: false,
        error: "Mesa atualizada, mas houve erro ao vincular os jogos novos.",
      };
    }
  }

  revalidatePath(`/mesas/${parsed.data.tableId}`);
  revalidatePath("/mesas");
  revalidatePath("/");
  revalidatePath("/match");

  return { success: true, data: { id: parsed.data.tableId } };
}

export async function requestJoinTableAction(
  tableId: string,
  message?: string
): Promise<ActionResult> {
  const parsed = requestJoinSchema.safeParse({ tableId, message });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para solicitar vaga.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para solicitar uma vaga.",
    };
  }

  const { data: table, error: tableError } = await supabase
    .from("game_tables")
    .select(GAME_TABLE_SAFE_COLUMNS)
    .eq("id", parsed.data.tableId)
    .maybeSingle();

  if (tableError || !table) {
    return {
      success: false,
      error: "Mesa não encontrada.",
    };
  }

  if (table.host_id === user.id) {
    return {
      success: false,
      error: "Você é o anfitrião desta mesa e já tem vaga garantida.",
    };
  }

  if (table.status !== "open") {
    return {
      success: false,
      error: "Esta mesa não está mais aberta para novas solicitações.",
    };
  }

  const { data: existingParticipant } = await supabase
    .from("table_participants")
    .select("id, status")
    .eq("table_id", parsed.data.tableId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingParticipant) {
    if (existingParticipant.status === "approved") {
      return {
        success: false,
        error: "Sua vaga já está confirmada nesta mesa.",
      };
    }
    if (existingParticipant.status === "pending") {
      return {
        success: false,
        error: "Você já enviou uma solicitação para esta mesa.",
      };
    }
    return {
      success: false,
      error: "Sua solicitação anterior foi recusada pelo anfitrião.",
    };
  }

  const { count: approvedCount } = await supabase
    .from("table_participants")
    .select("id", { count: "exact", head: true })
    .eq("table_id", parsed.data.tableId)
    .eq("status", "approved");

  if ((approvedCount ?? 0) + 1 >= table.max_players) {
    return {
      success: false,
      error: "Esta mesa já atingiu o limite máximo de jogadores.",
    };
  }

  const { error: insertError } = await supabase
    .from("table_participants")
    .insert({
      table_id: parsed.data.tableId,
      user_id: user.id,
      status: "pending",
      message: parsed.data.message || null,
    });

  if (insertError) {
    return {
      success: false,
      error:
        insertError.message ??
        "Não foi possível enviar sua solicitação de vaga.",
    };
  }

  const { data: requesterProfile } = await supabase
    .from("profiles")
    .select("username, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const requesterName = requesterProfile?.username
    ? `@${requesterProfile.username}`
    : "Um jogador";

  await createUserNotification({
    userId: table.host_id,
    type: "table_join_request",
    title: `Nova solicitação na mesa "${table.title}"`,
    body: parsed.data.message
      ? `${requesterName} pediu vaga na sua mesa: "${parsed.data.message}"`
      : `${requesterName} pediu para participar da sua mesa "${table.title}".`,
    link: `/mesas/${parsed.data.tableId}`,
    emailSubject: `Nova solicitação de vaga: ${table.title}`,
    emailCtaLabel: "Avaliar solicitação na mesa",
  });

  revalidatePath(`/mesas/${parsed.data.tableId}`);
  revalidatePath("/mesas");

  return { success: true };
}

export async function cancelJoinRequestAction(
  tableId: string
): Promise<ActionResult> {
  const idCheck = z.string().uuid("Mesa inválida.").safeParse(tableId);
  if (!idCheck.success) {
    return {
      success: false,
      error: idCheck.error.issues[0]?.message ?? "Mesa inválida.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para cancelar sua participação.",
    };
  }

  const { error } = await supabase
    .from("table_participants")
    .delete()
    .eq("table_id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return {
      success: false,
      error:
        error.message ?? "Não foi possível cancelar sua solicitação de vaga.",
    };
  }

  revalidatePath(`/mesas/${idCheck.data}`);
  revalidatePath("/mesas");

  return { success: true };
}

export async function updateParticipantStatusAction(
  tableId: string,
  participantId: string,
  status: Extract<ParticipantStatus, "approved" | "rejected">
): Promise<ActionResult> {
  const parsed = updateParticipantSchema.safeParse({
    tableId,
    participantId,
    status,
  });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para atualizar participante.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para gerenciar participantes.",
    };
  }

  const { data: table, error: tableError } = await supabase
    .from("game_tables")
    .select(GAME_TABLE_SAFE_COLUMNS)
    .eq("id", parsed.data.tableId)
    .maybeSingle();

  if (tableError || !table) {
    return {
      success: false,
      error: "Mesa não encontrada.",
    };
  }

  if (table.host_id !== user.id) {
    return {
      success: false,
      error: "Apenas o anfitrião da mesa pode aprovar ou recusar jogadores.",
    };
  }

  const { data: targetParticipant } = await supabase
    .from("table_participants")
    .select("id, user_id, status")
    .eq("id", parsed.data.participantId)
    .eq("table_id", parsed.data.tableId)
    .maybeSingle();

  if (!targetParticipant) {
    return {
      success: false,
      error: "Solicitação de participação não encontrada.",
    };
  }

  if (
    parsed.data.status === "approved" &&
    targetParticipant.status !== "approved"
  ) {
    const { count: currentApprovedCount } = await supabase
      .from("table_participants")
      .select("id", { count: "exact", head: true })
      .eq("table_id", parsed.data.tableId)
      .eq("status", "approved");

    if ((currentApprovedCount ?? 0) + 1 >= table.max_players) {
      return {
        success: false,
        error: "A mesa já atingiu o número máximo de jogadores confirmados.",
      };
    }
  }

  const { error: updateError } = await supabase
    .from("table_participants")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.participantId)
    .eq("table_id", parsed.data.tableId);

  if (updateError) {
    return {
      success: false,
      error:
        updateError.message ?? "Não foi possível atualizar o participante.",
    };
  }

  const { count: newApprovedCount } = await supabase
    .from("table_participants")
    .select("id", { count: "exact", head: true })
    .eq("table_id", parsed.data.tableId)
    .eq("status", "approved");

  const occupiedSeats = (newApprovedCount ?? 0) + 1;

  if (
    parsed.data.status === "approved" &&
    occupiedSeats >= table.max_players &&
    table.status === "open"
  ) {
    await supabase
      .from("game_tables")
      .update({ status: "full" })
      .eq("id", parsed.data.tableId)
      .eq("host_id", user.id);
  } else if (
    parsed.data.status === "rejected" &&
    occupiedSeats < table.max_players &&
    table.status === "full"
  ) {
    await supabase
      .from("game_tables")
      .update({ status: "open" })
      .eq("id", parsed.data.tableId)
      .eq("host_id", user.id);
  }

  if (
    parsed.data.status === "approved" &&
    targetParticipant.status !== "approved"
  ) {
    await createUserNotification({
      userId: targetParticipant.user_id,
      type: "table_approved",
      title: `Vaga confirmada em "${table.title}"`,
      body: `O anfitrião aprovou sua participação na mesa "${table.title}". Confira os detalhes e o chat!`,
      link: `/mesas/${parsed.data.tableId}`,
      emailSubject: `Vaga confirmada: ${table.title}`,
      emailCtaLabel: "Abrir mesa confirmada",
    });
  }

  revalidatePath(`/mesas/${parsed.data.tableId}`);
  revalidatePath("/mesas");

  return { success: true };
}

export async function updateTableStatusAction(
  tableId: string,
  status: TableStatus
): Promise<ActionResult> {
  const parsed = updateTableStatusSchema.safeParse({ tableId, status });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para alterar o status da mesa.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para alterar o status da mesa.",
    };
  }

  const { data: table, error: tableError } = await supabase
    .from("game_tables")
    .select(GAME_TABLE_SAFE_COLUMNS)
    .eq("id", parsed.data.tableId)
    .maybeSingle();

  if (tableError || !table) {
    return {
      success: false,
      error: "Mesa não encontrada.",
    };
  }

  if (table.host_id !== user.id) {
    return {
      success: false,
      error: "Apenas o anfitrião pode alterar o status desta mesa.",
    };
  }

  const { error: updateError } = await supabase
    .from("game_tables")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.tableId)
    .eq("host_id", user.id);

  if (updateError) {
    return {
      success: false,
      error:
        updateError.message ?? "Não foi possível atualizar o status da mesa.",
    };
  }

  revalidatePath(`/mesas/${parsed.data.tableId}`);
  revalidatePath("/mesas");
  revalidatePath("/");

  return { success: true };
}

export async function sendTableMessageAction(
  tableId: string,
  content: string
): Promise<ActionResult<Message>> {
  const parsed = sendMessageSchema.safeParse({ tableId, content });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Mensagem inválida para envio.",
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

  const { data: table } = await supabase
    .from("game_tables")
    .select(GAME_TABLE_SAFE_COLUMNS)
    .eq("id", parsed.data.tableId)
    .maybeSingle();

  if (!table) {
    return {
      success: false,
      error: "Mesa não encontrada.",
    };
  }

  if (table.host_id !== user.id) {
    const { data: participant } = await supabase
      .from("table_participants")
      .select("id, status")
      .eq("table_id", parsed.data.tableId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (participant?.status !== "approved") {
      return {
        success: false,
        error:
          "Apenas o anfitrião e jogadores aprovados podem enviar mensagens nesta mesa.",
      };
    }
  }

  const { data: insertedMessage, error: insertError } = await supabase
    .from("messages")
    .insert({
      sender_id: user.id,
      table_id: parsed.data.tableId,
      content: parsed.data.content,
    })
    .select("*")
    .single();

  if (insertError || !insertedMessage) {
    return {
      success: false,
      error:
        insertError?.message ??
        "Não foi possível enviar sua mensagem no momento.",
    };
  }

  return { success: true, data: insertedMessage };
}
