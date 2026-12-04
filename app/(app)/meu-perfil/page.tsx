import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loadProfileDetails } from "@/components/perfil/load-profile-data";
import { ProfileView } from "@/components/perfil/profile-view";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meu Perfil e Ludoteca | BG Manaus",
  description:
    "Gerencie seu perfil de jogador, sua coleção de jogos, wishlist e anúncios na comunidade BG Manaus.",
};

export default async function MeuPerfilPage() {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    redirect("/login?redirect=/meu-perfil");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/meu-perfil");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="space-y-3 py-8 text-center">
          <h1 className="text-lg font-bold text-foreground">
            Perfil ainda não inicializado
          </h1>
          <p className="text-sm text-muted-foreground">
            Não encontramos seu registro de perfil no momento. Tente sair e
            entrar novamente ou voltar para o início.
          </p>
          <Link href="/" className={buttonVariants({ variant: "default" })}>
            Voltar ao Início
          </Link>
        </CardContent>
      </Card>
    );
  }

  const details = await loadProfileDetails(profile.id);

  return (
    <ProfileView
      profile={profile}
      userGames={details.userGames}
      teams={details.teams}
      annualRanking={details.annualRanking}
      currentYear={details.currentYear}
      isOwnProfile={true}
    />
  );
}
