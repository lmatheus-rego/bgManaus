"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  isValidManausNeighborhood,
  normalizeNeighborhood,
} from "@/lib/constants/manaus";
import type { ActionResult } from "@/types/database";

const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
  redirectTo: z.string().optional(),
});

const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Informe seu nome completo (mínimo 2 caracteres).")
    .max(80, "O nome deve ter no máximo 80 caracteres."),
  username: z
    .string()
    .trim()
    .min(3, "O nome de usuário deve ter pelo menos 3 caracteres.")
    .max(24, "O nome de usuário deve ter no máximo 24 caracteres.")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Use apenas letras, números e sublinhado (_) no nome de usuário."
    ),
  neighborhood: z
    .string()
    .refine(
      (val) => isValidManausNeighborhood(val),
      "Selecione um bairro válido de Manaus."
    ),
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
});

export async function signInAction(input: {
  email: string;
  password: string;
  redirectTo?: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Dados de login inválidos.",
    };
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      success: false,
      error: "Supabase não configurado neste ambiente (.env).",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      success: false,
      error:
        error.message === "Invalid login credentials"
          ? "E-mail ou senha incorretos."
          : error.message,
    };
  }

  const target =
    parsed.data.redirectTo && parsed.data.redirectTo.startsWith("/")
      ? parsed.data.redirectTo
      : "/";

  revalidatePath("/", "layout");
  return { success: true, data: { redirectTo: target } };
}

export async function signUpAction(input: {
  fullName: string;
  username: string;
  neighborhood: string;
  email: string;
  password: string;
}): Promise<ActionResult<{ needsEmailConfirmation: boolean }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Dados de cadastro inválidos.",
    };
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      success: false,
      error: "Supabase não configurado neste ambiente (.env).",
    };
  }

  const supabase = await createClient();
  const cleanUsername = parsed.data.username.toLowerCase();

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", cleanUsername)
    .maybeSingle();

  if (existingProfile) {
    return {
      success: false,
      error: "Este nome de usuário já está em uso. Escolha outro.",
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        username: cleanUsername,
        neighborhood: normalizeNeighborhood(parsed.data.neighborhood),
      },
    },
  });

  if (error) {
    return {
      success: false,
      error:
        error.message.includes("already registered")
          ? "Este e-mail já possui uma conta cadastrada."
          : error.message,
    };
  }

  const needsEmailConfirmation = !data.session;
  revalidatePath("/", "layout");

  return {
    success: true,
    data: { needsEmailConfirmation },
  };
}

export async function signOutAction(): Promise<void> {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
