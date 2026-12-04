import type { User } from "@supabase/supabase-js";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

function buildSafeUsername(user: User): string {
  const metaUsername =
    typeof user.user_metadata?.username === "string"
      ? user.user_metadata.username
      : "";
  const emailPrefix = user.email ? user.email.split("@")[0] : "";
  const raw = (metaUsername || emailPrefix || "jogador")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");

  if (raw.length >= 3) {
    return raw.slice(0, 20);
  }
  return `jogador_${user.id.slice(0, 6)}`;
}

/**
 * Obtém o usuário autenticado atual e seu registro em `public.profiles`.
 * Caso o usuário exista no `auth.users` mas ainda não possua linha em `profiles`
 * (ex.: criado antes da migration ou direto no painel), cria automaticamente
 * um perfil padrão ("auto-heal") para que o jogador e o header funcionem imediatamente.
 */
export async function getCurrentUserAndProfile(): Promise<{
  user: User | null;
  profile: Profile | null;
}> {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    return { user: null, profile: null };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { user: null, profile: null };
    }

    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (existingProfile) {
      return { user, profile: existingProfile };
    }

    // Auto-heal caso o perfil ainda não exista na tabela profiles
    const writer = createAdminClient() ?? supabase;
    const baseUsername = buildSafeUsername(user);
    const fullName =
      typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : null;
    const neighborhood =
      typeof user.user_metadata?.neighborhood === "string" &&
      user.user_metadata.neighborhood.trim()
        ? user.user_metadata.neighborhood.trim()
        : "Outros";

    const tryInsert = async (usernameCandidate: string) =>
      writer
        .from("profiles")
        .upsert(
          {
            id: user.id,
            username: usernameCandidate,
            full_name: fullName,
            neighborhood,
          },
          { onConflict: "id" }
        )
        .select("*")
        .maybeSingle();

    let healed = await tryInsert(baseUsername);
    if (healed.error || !healed.data) {
      healed = await tryInsert(`${baseUsername}_${user.id.slice(0, 4)}`);
    }

    return {
      user,
      profile: healed.data ?? null,
    };
  } catch {
    return { user: null, profile: null };
  }
}

export async function getMyPrivateAddress(
  userId: string
): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("profile_private_data")
      .select("default_address")
      .eq("user_id", userId)
      .maybeSingle();

    return data?.default_address ?? null;
  } catch {
    return null;
  }
}
