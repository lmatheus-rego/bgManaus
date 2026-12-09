import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { loadProfileDetails } from "@/components/perfil/load-profile-data";
import { ProfileView } from "@/components/perfil/profile-view";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getCurrentUserAndProfile,
  getMyPrivateAddress,
} from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meu Perfil e Ludoteca | Mesa Aberta Manaus",
  description:
    "Gerencie seu perfil de jogador, favoritos, disponibilidade, coleção de jogos e anúncios.",
};

export default async function MeuPerfilPage() {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    redirect("/login?redirect=/meu-perfil");
  }

  const { user, profile, errorMessage } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login?redirect=/meu-perfil");
  }

  if (!profile) {
    return (
      <Card className="mx-auto max-w-xl border-amber-500/35">
        <CardContent className="space-y-4 py-8 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <AlertTriangle className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-foreground">
              Permissões do banco pendentes no Supabase
            </h1>
            <p className="text-sm text-muted-foreground">
              Sua conta está autenticada ({user.email}), mas o banco retornou
              erro ao ler ou criar seu perfil.
            </p>
            {errorMessage && (
              <p className="mx-auto max-w-md rounded-lg border border-border bg-muted/60 px-3 py-2 font-mono text-xs text-foreground">
                {errorMessage}
              </p>
            )}
            <p className="pt-1 text-xs text-muted-foreground">
              Execute a migration{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-semibold">
                supabase/migrations/0004_fix_grants_and_permissions.sql
              </code>{" "}
              no SQL Editor do Supabase e recarregue esta página.
            </p>
          </div>
          <Link href="/" className={buttonVariants({ variant: "default" })}>
            Voltar ao Início
          </Link>
        </CardContent>
      </Card>
    );
  }

  const ludopediaOAuthEnabled = Boolean(
    process.env.LUDOPEDIA_APP_ID?.trim() &&
      process.env.LUDOPEDIA_APP_KEY?.trim()
  );

  const supabase = await createClient();
  const [details, defaultAddress, ludopediaRes] = await Promise.all([
    loadProfileDetails(profile.id),
    getMyPrivateAddress(profile.id),
    supabase
      .from("user_ludopedia_connections")
      .select("ludopedia_username, last_synced_at")
      .eq("user_id", profile.id)
      .maybeSingle(),
  ]);

  const ludopediaConnection = ludopediaRes.data
    ? {
        username: ludopediaRes.data.ludopedia_username,
        lastSyncedAt: ludopediaRes.data.last_synced_at,
      }
    : null;

  return (
    <ProfileView
      profile={profile}
      userGames={details.userGames}
      teams={details.teams}
      annualRanking={details.annualRanking}
      currentYear={details.currentYear}
      isOwnProfile={true}
      defaultAddress={defaultAddress}
      playStats={details.playStats}
      ludopediaOAuthEnabled={ludopediaOAuthEnabled}
      ludopediaConnection={ludopediaConnection}
    />
  );
}
