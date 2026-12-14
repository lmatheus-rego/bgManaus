"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLabgAdminRole } from "@/lib/constants/manaus";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type {
  ActionResult,
  CommunityEvent,
  Competition,
  CompetitionStatus,
  CompetitionType,
  EventAttachment,
  Profile,
  RankingPoint,
  Team,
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "O nome da equipe deve ter pelo menos 2 caracteres.")
    .max(60, "O nome da equipe deve ter no máximo 60 caracteres."),
  description: z
    .string()
    .trim()
    .max(300, "A descrição deve ter no máximo 300 caracteres.")
    .optional(),
});

const addTeamMemberSchema = z.object({
  teamId: z.string().uuid("Equipe inválida."),
  usernameOrId: z
    .string()
    .trim()
    .min(2, "Informe o @username ou ID do jogador.")
    .max(80, "Identificador muito longo."),
});

const teamIdSchema = z.string().uuid("Identificador de equipe inválido.");

const createCompetitionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "O título da competição deve ter pelo menos 3 caracteres.")
    .max(120, "O título deve ter no máximo 120 caracteres."),
  description: z
    .string()
    .trim()
    .max(600, "A descrição deve ter no máximo 600 caracteres.")
    .optional(),
  competitionType: z.enum(["individual", "team"], {
    message: "Selecione o tipo da competição.",
  }),
  month: z
    .number()
    .int("O mês deve ser um número inteiro.")
    .min(1, "Mês inválido.")
    .max(12, "Mês inválido."),
  year: z
    .number()
    .int("O ano deve ser um número inteiro.")
    .min(2020, "Ano mínimo é 2020.")
    .max(2100, "Ano máximo é 2100."),
  gameId: z.string().uuid("Jogo inválido.").nullable().optional(),
  status: z.enum(["upcoming", "active", "finished"]).default("upcoming"),
});

const updateCompetitionStatusSchema = z.object({
  competitionId: z.string().uuid("Competição inválida."),
  status: z.enum(["upcoming", "active", "finished"], {
    message: "Status inválido.",
  }),
});

const upsertRankingPointSchema = z.object({
  competitionId: z.string().uuid("Competição inválida."),
  targetType: z.enum(["individual", "team"], {
    message: "Tipo de participante inválido.",
  }),
  targetId: z.string().uuid("Selecione um jogador ou equipe válida."),
  points: z
    .number()
    .int("Os pontos devem ser um número inteiro.")
    .min(0, "Os pontos não podem ser negativos.")
    .max(100000, "Pontuação máxima excedida."),
  placement: z
    .number()
    .int("A colocação deve ser um número inteiro.")
    .min(1, "A colocação mínima é 1º lugar.")
    .max(1000, "Colocação máxima excedida.")
    .nullable()
    .optional(),
});

const pointIdSchema = z.string().uuid("Identificador de pontuação inválido.");

const eventAttachmentSchema = z.object({
  name: z.string().trim().min(1).max(160),
  url: z.string().trim().url("URL de anexo inválida."),
  type: z.string().trim().max(120).optional(),
  size: z.number().int().nonnegative().optional(),
});

const createEventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "O título do evento deve ter pelo menos 3 caracteres.")
    .max(140, "O título deve ter no máximo 140 caracteres."),
  description: z
    .string()
    .trim()
    .min(10, "A descrição deve ter pelo menos 10 caracteres.")
    .max(3000, "A descrição deve ter no máximo 3000 caracteres."),
  eventDate: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Informe uma data e hora válidas para o evento.",
    }),
  venueName: z
    .string()
    .trim()
    .min(2, "Informe o nome do local.")
    .max(140, "Nome do local muito longo."),
  neighborhood: z
    .string()
    .trim()
    .min(2, "Selecione o bairro do evento.")
    .max(80, "Bairro inválido."),
  address: z
    .string()
    .trim()
    .min(5, "Informe o endereço completo do local.")
    .max(240, "Endereço muito longo."),
  bannerUrl: z
    .string()
    .trim()
    .url("URL do banner inválida.")
    .nullable()
    .optional()
    .or(z.literal("")),
  externalLink: z
    .string()
    .trim()
    .url("Informe um link externo válido (começando com http:// ou https://).")
    .nullable()
    .optional()
    .or(z.literal("")),
  galleryUrls: z
    .array(z.string().trim().url("URL de foto da galeria inválida."))
    .max(20, "Limite de 20 fotos na galeria por evento.")
    .optional()
    .default([]),
  attachments: z
    .array(eventAttachmentSchema)
    .max(15, "Limite de 15 anexos por evento.")
    .optional()
    .default([]),
});

const updateEventSchema = createEventSchema.extend({
  eventId: z.string().uuid("Identificador de evento inválido."),
});

const eventIdSchema = z.string().uuid("Identificador de evento inválido.");

async function requireStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Você precisa estar logado para realizar esta ação.",
    };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    return {
      ok: false as const,
      error: "Não foi possível verificar suas permissões de acesso.",
    };
  }

  if (!isLabgAdminRole(profile.role)) {
    return {
      ok: false as const,
      error: "Acesso restrito a Administradores LABG.",
    };
  }

  return {
    ok: true as const,
    supabase: createAdminClient() ?? supabase,
    user,
    profile,
  };
}

export async function createTeamAction(input: {
  name: string;
  description?: string;
}): Promise<ActionResult<Team>> {
  const parsed = createTeamSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para criar a equipe.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para criar uma equipe.",
    };
  }

  const { data: team, error: teamError } = await supabase
    .from("teams")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description || null,
      captain_id: user.id,
    })
    .select("*")
    .single();

  if (teamError || !team) {
    if (teamError?.code === "23505") {
      return {
        success: false,
        error: "Já existe uma equipe cadastrada com esse nome.",
      };
    }
    return {
      success: false,
      error: teamError?.message ?? "Não foi possível criar a equipe.",
    };
  }

  const { error: memberError } = await supabase.from("team_members").insert({
    team_id: team.id,
    user_id: user.id,
  });

  if (memberError) {
    await supabase.from("teams").delete().eq("id", team.id);
    return {
      success: false,
      error: "Não foi possível vincular você como capitão da equipe.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  return { success: true, data: team };
}

export async function addTeamMemberAction(input: {
  teamId: string;
  usernameOrId: string;
}): Promise<ActionResult<Profile>> {
  const parsed = addTeamMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para adicionar membro.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para gerenciar membros.",
    };
  }

  const [{ data: team }, { data: currentProfile }] = await Promise.all([
    supabase
      .from("teams")
      .select("id, captain_id")
      .eq("id", parsed.data.teamId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (!team) {
    return {
      success: false,
      error: "Equipe não encontrada.",
    };
  }

  const isStaff =
    currentProfile?.role === "admin" || currentProfile?.role === "organizer";
  if (team.captain_id !== user.id && !isStaff) {
    return {
      success: false,
      error: "Apenas o capitão da equipe ou a organização pode adicionar membros.",
    };
  }

  const rawIdentifier = parsed.data.usernameOrId.trim();
  const isUuid = UUID_REGEX.test(rawIdentifier);
  const cleanUsername = rawIdentifier.replace(/^@+/, "").toLowerCase();

  let targetQuery = supabase.from("profiles").select("*");
  if (isUuid) {
    targetQuery = targetQuery.eq("id", rawIdentifier);
  } else {
    targetQuery = targetQuery.ilike("username", cleanUsername);
  }

  const { data: targetProfile, error: profileError } =
    await targetQuery.maybeSingle();

  if (profileError || !targetProfile) {
    return {
      success: false,
      error:
        "Jogador não encontrado. Confira o @username ou identificador informado.",
    };
  }

  const { data: existingMember } = await supabase
    .from("team_members")
    .select("id")
    .eq("team_id", team.id)
    .eq("user_id", targetProfile.id)
    .maybeSingle();

  if (existingMember) {
    return {
      success: false,
      error: `@${targetProfile.username} já faz parte desta equipe.`,
    };
  }

  const { error: insertError } = await supabase.from("team_members").insert({
    team_id: team.id,
    user_id: targetProfile.id,
  });

  if (insertError) {
    return {
      success: false,
      error: insertError.message ?? "Não foi possível adicionar o jogador.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  return { success: true, data: targetProfile };
}

export async function leaveTeamAction(
  teamId: string
): Promise<ActionResult<{ message: string }>> {
  const parsedId = teamIdSchema.safeParse(teamId);
  if (!parsedId.success) {
    return {
      success: false,
      error: parsedId.error.issues[0]?.message ?? "Equipe inválida.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para sair da equipe.",
    };
  }

  const { data: team } = await supabase
    .from("teams")
    .select("id, name, captain_id")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (!team) {
    return {
      success: false,
      error: "Equipe não encontrada.",
    };
  }

  const { data: members } = await supabase
    .from("team_members")
    .select("id, user_id, joined_at")
    .eq("team_id", team.id)
    .order("joined_at", { ascending: true });

  const isMember = (members ?? []).some((m) => m.user_id === user.id);
  if (!isMember && team.captain_id !== user.id) {
    return {
      success: false,
      error: "Você não faz parte desta equipe.",
    };
  }

  if (team.captain_id === user.id) {
    const otherMembers = (members ?? []).filter((m) => m.user_id !== user.id);

    if (otherMembers.length === 0) {
      const { error: deleteTeamError } = await supabase
        .from("teams")
        .delete()
        .eq("id", team.id);

      if (deleteTeamError) {
        return {
          success: false,
          error:
            deleteTeamError.message ??
            "Não foi possível encerrar a equipe ao sair.",
        };
      }

      revalidatePath("/ranking");
      revalidatePath("/admin/competicoes");
      return {
        success: true,
        data: {
          message: `Você era o único integrante e a equipe "${team.name}" foi encerrada.`,
        },
      };
    }

    const nextCaptain = otherMembers[0];
    const { error: transferError } = await supabase
      .from("teams")
      .update({ captain_id: nextCaptain.user_id })
      .eq("id", team.id);

    if (transferError) {
      return {
        success: false,
        error:
          transferError.message ??
          "Não foi possível transferir a capitania antes de sair.",
      };
    }

    const { error: removeSelfError } = await supabase
      .from("team_members")
      .delete()
      .eq("team_id", team.id)
      .eq("user_id", user.id);

    if (removeSelfError) {
      return {
        success: false,
        error:
          removeSelfError.message ??
          "Capitania transferida, mas houve erro ao remover seu vínculo.",
      };
    }

    revalidatePath("/ranking");
    revalidatePath("/admin/competicoes");
    return {
      success: true,
      data: {
        message: `Você saiu da equipe "${team.name}" e a capitania foi transferida automaticamente para o próximo integrante.`,
      },
    };
  }

  const { error: leaveError } = await supabase
    .from("team_members")
    .delete()
    .eq("team_id", team.id)
    .eq("user_id", user.id);

  if (leaveError) {
    return {
      success: false,
      error: leaveError.message ?? "Não foi possível sair da equipe.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  return {
    success: true,
    data: { message: `Você saiu da equipe "${team.name}".` },
  };
}

export async function createCompetitionAction(input: {
  title: string;
  description?: string;
  competitionType: CompetitionType;
  month: number;
  year: number;
  gameId?: string | null;
  status?: CompetitionStatus;
}): Promise<ActionResult<Competition>> {
  const parsed = createCompetitionSchema.safeParse({
    ...input,
    gameId: input.gameId || null,
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para criar a competição.",
    };
  }

  const staff = await requireStaff();
  if (!staff.ok) {
    return { success: false, error: staff.error };
  }

  const { data, error } = await staff.supabase
    .from("competitions")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description || null,
      competition_type: parsed.data.competitionType,
      month: parsed.data.month,
      year: parsed.data.year,
      game_id: parsed.data.gameId ?? null,
      status: parsed.data.status,
      created_by: staff.user.id,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível criar a etapa da competição.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  return { success: true, data };
}

export async function updateCompetitionStatusAction(
  competitionId: string,
  status: CompetitionStatus
): Promise<ActionResult<Competition>> {
  const parsed = updateCompetitionStatusSchema.safeParse({
    competitionId,
    status,
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para atualizar status.",
    };
  }

  const staff = await requireStaff();
  if (!staff.ok) {
    return { success: false, error: staff.error };
  }

  const { data, error } = await staff.supabase
    .from("competitions")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.competitionId)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível atualizar o status.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  return { success: true, data };
}

export async function upsertRankingPointAction(input: {
  competitionId: string;
  targetType: "individual" | "team";
  targetId: string;
  points: number;
  placement?: number | null;
}): Promise<ActionResult<RankingPoint>> {
  const parsed = upsertRankingPointSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para lançar pontuação.",
    };
  }

  const staff = await requireStaff();
  if (!staff.ok) {
    return { success: false, error: staff.error };
  }

  const { data: competition, error: compError } = await staff.supabase
    .from("competitions")
    .select("id, competition_type")
    .eq("id", parsed.data.competitionId)
    .maybeSingle();

  if (compError || !competition) {
    return {
      success: false,
      error: "Competição não encontrada.",
    };
  }

  if (competition.competition_type !== parsed.data.targetType) {
    return {
      success: false,
      error:
        competition.competition_type === "individual"
          ? "Esta etapa é Individual e só aceita lançamentos para jogadores."
          : "Esta etapa é de Grupos/Equipes e só aceita lançamentos para equipes.",
    };
  }

  const placementValue = parsed.data.placement ?? null;

  if (parsed.data.targetType === "individual") {
    const { data: existing } = await staff.supabase
      .from("ranking_points")
      .select("id")
      .eq("competition_id", parsed.data.competitionId)
      .eq("user_id", parsed.data.targetId)
      .maybeSingle();

    if (existing) {
      const { data: updated, error: updateError } = await staff.supabase
        .from("ranking_points")
        .update({
          points: parsed.data.points,
          placement: placementValue,
        })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (updateError || !updated) {
        return {
          success: false,
          error:
            updateError?.message ?? "Não foi possível atualizar a pontuação.",
        };
      }

      revalidatePath("/ranking");
      revalidatePath("/admin/competicoes");
      revalidatePath("/");
      return { success: true, data: updated };
    }

    const { data: inserted, error: insertError } = await staff.supabase
      .from("ranking_points")
      .insert({
        competition_id: parsed.data.competitionId,
        user_id: parsed.data.targetId,
        team_id: null,
        points: parsed.data.points,
        placement: placementValue,
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      return {
        success: false,
        error: insertError?.message ?? "Não foi possível salvar a pontuação.",
      };
    }

    revalidatePath("/ranking");
    revalidatePath("/admin/competicoes");
    revalidatePath("/");
    return { success: true, data: inserted };
  }

  // targetType === "team"
  const { data: existingTeamPoint } = await staff.supabase
    .from("ranking_points")
    .select("id")
    .eq("competition_id", parsed.data.competitionId)
    .eq("team_id", parsed.data.targetId)
    .maybeSingle();

  if (existingTeamPoint) {
    const { data: updated, error: updateError } = await staff.supabase
      .from("ranking_points")
      .update({
        points: parsed.data.points,
        placement: placementValue,
      })
      .eq("id", existingTeamPoint.id)
      .select("*")
      .single();

    if (updateError || !updated) {
      return {
        success: false,
        error:
          updateError?.message ??
          "Não foi possível atualizar a pontuação da equipe.",
      };
    }

    revalidatePath("/ranking");
    revalidatePath("/admin/competicoes");
    revalidatePath("/");
    return { success: true, data: updated };
  }

  const { data: inserted, error: insertError } = await staff.supabase
    .from("ranking_points")
    .insert({
      competition_id: parsed.data.competitionId,
      user_id: null,
      team_id: parsed.data.targetId,
      points: parsed.data.points,
      placement: placementValue,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    return {
      success: false,
      error:
        insertError?.message ??
        "Não foi possível salvar a pontuação da equipe.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  revalidatePath("/");
  return { success: true, data: inserted };
}

export async function deleteRankingPointAction(
  pointId: string
): Promise<ActionResult<void>> {
  const parsedId = pointIdSchema.safeParse(pointId);
  if (!parsedId.success) {
    return {
      success: false,
      error: parsedId.error.issues[0]?.message ?? "Pontuação inválida.",
    };
  }

  const staff = await requireStaff();
  if (!staff.ok) {
    return { success: false, error: staff.error };
  }

  const { error } = await staff.supabase
    .from("ranking_points")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return {
      success: false,
      error: error.message ?? "Não foi possível excluir a pontuação.",
    };
  }

  revalidatePath("/ranking");
  revalidatePath("/admin/competicoes");
  revalidatePath("/");
  return { success: true };
}

export async function createEventAction(input: {
  title: string;
  description: string;
  eventDate: string;
  venueName: string;
  neighborhood: string;
  address: string;
  bannerUrl?: string | null;
  externalLink?: string | null;
  galleryUrls?: string[];
  attachments?: EventAttachment[];
}): Promise<ActionResult<CommunityEvent>> {
  const parsed = createEventSchema.safeParse({
    ...input,
    bannerUrl: input.bannerUrl || null,
    externalLink: input.externalLink || null,
    galleryUrls: input.galleryUrls ?? [],
    attachments: input.attachments ?? [],
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para publicar o evento.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para publicar um evento.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const isStaff = isLabgAdminRole(profile?.role);
  const dbClient = isStaff ? (createAdminClient() ?? supabase) : supabase;
  const isoDate = new Date(parsed.data.eventDate).toISOString();

  const baseInsert = {
    organizer_id: user.id,
    title: parsed.data.title,
    description: parsed.data.description,
    event_date: isoDate,
    venue_name: parsed.data.venueName,
    neighborhood: parsed.data.neighborhood,
    address: parsed.data.address,
    banner_url: parsed.data.bannerUrl || null,
    external_link: parsed.data.externalLink || null,
  };

  const fullInsert = {
    ...baseInsert,
    gallery_urls: parsed.data.galleryUrls,
    attachments: parsed.data.attachments,
  };

  let created: CommunityEvent | null = null;
  let lastErr: { code?: string; message?: string } | null = null;

  const attemptFull = await dbClient
    .from("events")
    .insert(fullInsert)
    .select("*")
    .single();

  if (attemptFull.data) {
    created = attemptFull.data;
  } else {
    lastErr = attemptFull.error;
    if (isMissingColumnError(attemptFull.error)) {
      const attemptBase = await dbClient
        .from("events")
        .insert(baseInsert)
        .select("*")
        .single();
      if (attemptBase.data) {
        created = attemptBase.data;
      } else {
        lastErr = attemptBase.error;
      }
    }
  }

  if (!created) {
    return {
      success: false,
      error: lastErr?.message ?? "Não foi possível publicar o evento.",
    };
  }

  revalidatePath("/eventos");
  revalidatePath("/");
  return { success: true, data: created };
}

export async function updateEventAction(input: {
  eventId: string;
  title: string;
  description: string;
  eventDate: string;
  venueName: string;
  neighborhood: string;
  address: string;
  bannerUrl?: string | null;
  externalLink?: string | null;
  galleryUrls?: string[];
  attachments?: EventAttachment[];
}): Promise<ActionResult<CommunityEvent>> {
  const parsed = updateEventSchema.safeParse({
    ...input,
    bannerUrl: input.bannerUrl || null,
    externalLink: input.externalLink || null,
    galleryUrls: input.galleryUrls ?? [],
    attachments: input.attachments ?? [],
  });

  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para atualizar o evento.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para editar um evento.",
    };
  }

  const [{ data: existingEvent }, { data: profile }] = await Promise.all([
    supabase
      .from("events")
      .select("id, organizer_id")
      .eq("id", parsed.data.eventId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (!existingEvent) {
    return { success: false, error: "Evento não encontrado." };
  }

  const isStaff = isLabgAdminRole(profile?.role);
  if (existingEvent.organizer_id !== user.id && !isStaff) {
    return {
      success: false,
      error: "Apenas o organizador ou um Administrador LABG pode editar este evento.",
    };
  }

  const dbClient = isStaff ? (createAdminClient() ?? supabase) : supabase;
  const isoDate = new Date(parsed.data.eventDate).toISOString();

  const baseUpdate = {
    title: parsed.data.title,
    description: parsed.data.description,
    event_date: isoDate,
    venue_name: parsed.data.venueName,
    neighborhood: parsed.data.neighborhood,
    address: parsed.data.address,
    banner_url: parsed.data.bannerUrl || null,
    external_link: parsed.data.externalLink || null,
  };

  const fullUpdate = {
    ...baseUpdate,
    gallery_urls: parsed.data.galleryUrls,
    attachments: parsed.data.attachments,
  };

  let updated: CommunityEvent | null = null;
  let lastErr: { code?: string; message?: string } | null = null;

  const attemptFull = await dbClient
    .from("events")
    .update(fullUpdate)
    .eq("id", parsed.data.eventId)
    .select("*")
    .single();

  if (attemptFull.data) {
    updated = attemptFull.data;
  } else {
    lastErr = attemptFull.error;
    if (isMissingColumnError(attemptFull.error)) {
      if (
        parsed.data.galleryUrls.length > 0 ||
        parsed.data.attachments.length > 0
      ) {
        return {
          success: false,
          error:
            "Para salvar fotos da galeria e anexos, execute a migration 0010_labg_admin_and_event_media.sql no Supabase.",
        };
      }
      const attemptBase = await dbClient
        .from("events")
        .update(baseUpdate)
        .eq("id", parsed.data.eventId)
        .select("*")
        .single();
      if (attemptBase.data) {
        updated = attemptBase.data;
      } else {
        lastErr = attemptBase.error;
      }
    }
  }

  if (!updated) {
    return {
      success: false,
      error: lastErr?.message ?? "Não foi possível atualizar o evento.",
    };
  }

  revalidatePath("/eventos");
  revalidatePath("/");
  return { success: true, data: updated };
}

export async function deleteEventAction(
  eventId: string
): Promise<ActionResult<void>> {
  const parsedId = eventIdSchema.safeParse(eventId);
  if (!parsedId.success) {
    return {
      success: false,
      error: parsedId.error.issues[0]?.message ?? "Evento inválido.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para excluir um evento.",
    };
  }

  const [{ data: event }, { data: profile }] = await Promise.all([
    supabase
      .from("events")
      .select("id, organizer_id")
      .eq("id", parsedId.data)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (!event) {
    return {
      success: false,
      error: "Evento não encontrado.",
    };
  }

  const isStaff = isLabgAdminRole(profile?.role);
  if (event.organizer_id !== user.id && !isStaff) {
    return {
      success: false,
      error: "Apenas o organizador do evento ou um Administrador LABG pode excluí-lo.",
    };
  }

  const dbClient = isStaff ? (createAdminClient() ?? supabase) : supabase;
  const { error } = await dbClient
    .from("events")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return {
      success: false,
      error: error.message ?? "Não foi possível excluir o evento.",
    };
  }

  revalidatePath("/eventos");
  revalidatePath("/");
  return { success: true };
}
