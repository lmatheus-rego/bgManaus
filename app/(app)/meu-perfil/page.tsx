import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loadProfileDetails } from "@/components/perfil/load-profile-data";
import { ProfileView } from "@/components/perfil/profile-view";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getCurrentUserAndProfile,
  getMyPrivateAddress,
} from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Meu Perfil e Ludoteca | BG Manaus",
  description:
    "Gerencie seu perfil de jogador, favoritos, disponibilidade, coleção de jogos e anúncios na comunidade BG Manaus.",
};

export default async function MeuPerfilPage() {
  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    redirect("/login?redirect=/meu-perfil");
  }

  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login?redirect=/meu-perfil");
  }

  if (!profile) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardContent className="space-y-3 py-8 text-center">
          <h1 className="text-lg font-bold text-foreground">
            Não foi possível carregar seu perfil
          </h1>
          <p className="text-sm text-muted-foreground">
            Verifique se as migrations SQL do Supabase foram aplicadas e tente
            novamente.
          </p>
          <Link href="/" className={buttonVariants({ variant: "default" })}>
            Voltar ao Início
          </Link>
        </CardContent>
      </Card>
    );
  }

  const [details, defaultAddress] = await Promise.all([
    loadProfileDetails(profile.id),
    getMyPrivateAddress(profile.id),
  ]);

  return (
    <ProfileView
      profile={profile}
      userGames={details.userGames}
      teams={details.teams}
      annualRanking={details.annualRanking}
      currentYear={details.currentYear}
      isOwnProfile={true}
      defaultAddress={defaultAddress}
    />
  );
}
