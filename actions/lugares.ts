"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  getNeighborhoodCoords,
  isLabgAdminRole,
  isValidManausNeighborhood,
  normalizeNeighborhood,
} from "@/lib/constants/manaus";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type {
  ActionResult,
  Venue,
  VenueService,
  VenueStatus,
} from "@/types/database";

const VENUE_SERVICE_VALUES = [
  "venda",
  "aluguel",
  "jogatina",
  "rpg",
  "cardgame",
] as const;

function normalizeOptionalInstagram(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("@")) {
    const handle = trimmed.slice(1).replace(/[^a-zA-Z0-9._]/g, "");
    return handle ? `https://instagram.com/${handle}` : null;
  }
  return trimmed;
}

function isValidHttpUrl(val: string): boolean {
  try {
    const url = new URL(val);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const venuePayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe o nome do local (mínimo 2 caracteres).")
    .max(120, "O nome do local deve ter no máximo 120 caracteres."),
  description: z
    .string()
    .trim()
    .min(10, "Descreva o local com pelo menos 10 caracteres.")
    .max(2000, "A descrição deve ter no máximo 2000 caracteres."),
  services: z
    .array(
      z.enum(VENUE_SERVICE_VALUES, {
        message: "Serviço inválido selecionado.",
      })
    )
    .min(1, "Selecione pelo menos um serviço oferecido pelo local."),
  neighborhood: z
    .string()
    .trim()
    .refine((val) => isValidManausNeighborhood(val), {
      message: "Selecione um bairro válido de Manaus.",
    }),
  address: z
    .string()
    .trim()
    .min(5, "Informe o endereço completo do local.")
    .max(240, "O endereço deve ter no máximo 240 caracteres."),
  openingHours: z
    .string()
    .trim()
    .max(120, "O horário de funcionamento deve ter no máximo 120 caracteres.")
    .nullable()
    .optional(),
  phoneWhatsapp: z
    .string()
    .trim()
    .max(40, "O telefone/WhatsApp deve ter no máximo 40 caracteres.")
    .nullable()
    .optional(),
  instagramUrl: z
    .string()
    .trim()
    .max(240, "Link do Instagram muito longo.")
    .nullable()
    .optional(),
  websiteUrl: z
    .string()
    .trim()
    .max(240, "URL do site muito longa.")
    .nullable()
    .optional(),
  imageUrl: z
    .string()
    .trim()
    .max(500, "URL da imagem muito longa.")
    .nullable()
    .optional(),
});

const reviewVenueSchema = z.object({
  venueId: z.string().uuid("Lugar inválido."),
  status: z.enum(["approved", "rejected"], {
    message: "Status de revisão inválido.",
  }),
});

const venueIdSchema = z.string().uuid("Identificador de lugar inválido.");

export interface VenueFormPayload {
  name: string;
  description: string;
  services: VenueService[];
  neighborhood: string;
  address: string;
  openingHours?: string | null;
  phoneWhatsapp?: string | null;
  instagramUrl?: string | null;
  websiteUrl?: string | null;
  imageUrl?: string | null;
}

function validateAndNormalizeVenuePayload(input: VenueFormPayload):
  | {
      ok: true;
      data: {
        name: string;
        description: string;
        services: VenueService[];
        neighborhood: string;
        address: string;
        latitude: number;
        longitude: number;
        opening_hours: string | null;
        phone_whatsapp: string | null;
        instagram_url: string | null;
        website_url: string | null;
        image_url: string | null;
      };
    }
  | { ok: false; error: string } {
  const parsed = venuePayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos para cadastrar o lugar.",
    };
  }

  const normalizedInstagram = normalizeOptionalInstagram(
    parsed.data.instagramUrl
  );
  if (normalizedInstagram && !isValidHttpUrl(normalizedInstagram)) {
    return {
      ok: false,
      error:
        "Informe um link válido do Instagram (https://instagram.com/...) ou @usuario.",
    };
  }

  const cleanWebsite = parsed.data.websiteUrl?.trim() || null;
  if (cleanWebsite && !isValidHttpUrl(cleanWebsite)) {
    return {
      ok: false,
      error: "Informe um link válido para o site (começando com http:// ou https://).",
    };
  }

  const cleanImage = parsed.data.imageUrl?.trim() || null;
  if (cleanImage && !isValidHttpUrl(cleanImage)) {
    return {
      ok: false,
      error: "URL da foto do local inválida.",
    };
  }

  const normalizedNeighborhood = normalizeNeighborhood(parsed.data.neighborhood);
  const coords = getNeighborhoodCoords(normalizedNeighborhood);
  const uniqueServices = Array.from(new Set(parsed.data.services));

  return {
    ok: true,
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      services: uniqueServices,
      neighborhood: normalizedNeighborhood,
      address: parsed.data.address,
      latitude: coords.lat,
      longitude: coords.lng,
      opening_hours: parsed.data.openingHours?.trim() || null,
      phone_whatsapp: parsed.data.phoneWhatsapp?.trim() || null,
      instagram_url: normalizedInstagram,
      website_url: cleanWebsite,
      image_url: cleanImage,
    },
  };
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Você precisa estar autenticado para realizar esta ação.",
    };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    return {
      ok: false as const,
      error: "Não foi possível validar suas permissões.",
    };
  }

  if (!isLabgAdminRole(profile.role)) {
    return {
      ok: false as const,
      error:
        "Acesso restrito a Administradores LABG do Mesa Aberta Manaus.",
    };
  }

  return {
    ok: true as const,
    supabase: createAdminClient() ?? supabase,
    user,
    profile,
  };
}

export async function submitVenueRequestAction(
  input: VenueFormPayload
): Promise<ActionResult<Venue>> {
  const validated = validateAndNormalizeVenuePayload(input);
  if (!validated.ok) {
    return { success: false, error: validated.error };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Você precisa estar logado para sugerir um lugar.",
    };
  }

  const { data, error } = await supabase
    .from("venues")
    .insert({
      ...validated.data,
      status: "pending",
      submitted_by: user.id,
      approved_by: null,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error:
        error?.message ?? "Não foi possível enviar sua solicitação de lugar.",
    };
  }

  revalidatePath("/lugares");
  revalidatePath("/admin/lugares");
  return { success: true, data };
}

export async function adminCreateVenueAction(
  input: VenueFormPayload
): Promise<ActionResult<Venue>> {
  const validated = validateAndNormalizeVenuePayload(input);
  if (!validated.ok) {
    return { success: false, error: validated.error };
  }

  const admin = await requireAdmin();
  if (!admin.ok) {
    return { success: false, error: admin.error };
  }

  const { data, error } = await admin.supabase
    .from("venues")
    .insert({
      ...validated.data,
      status: "approved",
      submitted_by: admin.user.id,
      approved_by: admin.user.id,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível cadastrar o lugar.",
    };
  }

  revalidatePath("/lugares");
  revalidatePath("/admin/lugares");
  revalidatePath("/");
  return { success: true, data };
}

export async function adminReviewVenueAction(input: {
  venueId: string;
  status: Extract<VenueStatus, "approved" | "rejected">;
}): Promise<ActionResult<Venue>> {
  const parsed = reviewVenueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Dados inválidos para revisão.",
    };
  }

  const admin = await requireAdmin();
  if (!admin.ok) {
    return { success: false, error: admin.error };
  }

  const { data, error } = await admin.supabase
    .from("venues")
    .update({
      status: parsed.data.status,
      approved_by: admin.user.id,
    })
    .eq("id", parsed.data.venueId)
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      error: error?.message ?? "Não foi possível atualizar o status do lugar.",
    };
  }

  revalidatePath("/lugares");
  revalidatePath("/admin/lugares");
  revalidatePath("/");
  return { success: true, data };
}

export async function adminDeleteVenueAction(
  venueId: string
): Promise<ActionResult<void>> {
  const parsedId = venueIdSchema.safeParse(venueId);
  if (!parsedId.success) {
    return {
      success: false,
      error:
        parsedId.error.issues[0]?.message ?? "Identificador de lugar inválido.",
    };
  }

  const admin = await requireAdmin();
  if (!admin.ok) {
    return { success: false, error: admin.error };
  }

  const { error } = await admin.supabase
    .from("venues")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return {
      success: false,
      error: error.message ?? "Não foi possível excluir o lugar.",
    };
  }

  revalidatePath("/lugares");
  revalidatePath("/admin/lugares");
  revalidatePath("/");
  return { success: true };
}
