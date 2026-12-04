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
 * Caso o usuário exista no `auth.users` mas ainda não possua linha em `profiles`,
 * tenta criar automaticamente ("auto-heal") via service_role e com fallback pelo
 * client autenticado. Também informa `errorCode`/`errorMessage` caso haja bloqueio
 * de permissão SQL (ex.: 42501 por falta de GRANT no Supabase).
 */
export async function getCurrentUserAndProfile(): Promise<{
  user: User | null;
  profile: Profile | null;
  errorMessage?: string | null;
}> {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    return { user: null, profile: null, errorMessage: null };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { user: null, profile: null, errorMessage: null };
    }

    const { data: existingProfile, error: selectError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (existingProfile) {
      return { user, profile: existingProfile, errorMessage: null };
    }

    if (selectError) {
      const adminClient = createAdminClient();
      if (adminClient) {
        const adminCheck = await adminClient
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (adminCheck.data) {
          return { user, profile: adminCheck.data, errorMessage: null };
        }
      }
      return {
        user,
        profile: null,
        errorMessage: selectError.message,
      };
    }

    // Auto-heal caso o perfil ainda não exista na tabela profiles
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

    const tryWithClient = async (
      client: typeof supabase,
      usernameCandidate: string
    ) =>
      client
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

    const admin = createAdminClient();
    let healed = admin
      ? await tryWithClient(admin, baseUsername)
      : await tryWithClient(supabase, baseUsername);

    if (healed.error || !healed.data) {
      healed = admin
        ? await tryWithClient(admin, `${baseUsername}_${user.id.slice(0, 4)}`)
        : await tryWithClient(
            supabase,
            `${baseUsername}_${user.id.slice(0, 4)}`
          );
    }

    // Caso o adminClient tenha falhado (ex.: 42501 para service_role), tenta pelo client autenticado
    if ((healed.error || !healed.data) && admin) {
      healed = await tryWithClient(
        supabase,
        `${baseUsername}_${user.id.slice(0, 4)}`
      );
    }

    return {
      user,
      profile: healed.data ?? null,
      errorMessage: healed.error?.message ?? null,
    };
  } catch {
    return { user: null, profile: null, errorMessage: null };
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
