import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { isLabgAdminRole } from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AdminCompeticoesClient,
  type AdminCompetitionItem,
  type AdminProfileOption,
  type AdminRankingPointItem,
  type AdminTeamOption,
} from "@/components/ranking/admin-competicoes-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Competições LABG",
  description:
    "Painel de organizadores e administradores para gerenciar etapas mensais e pontuações do Ranking Oficial da LABG.",
};

export default async function AdminCompeticoesPage() {
  let isAuthenticated = false;
  let isStaff = false;
  let competitions: AdminCompetitionItem[] = [];
  let rankingPoints: AdminRankingPointItem[] = [];
  let profiles: AdminProfileOption[] = [];
  let teams: AdminTeamOption[] = [];

  const now = new Date();
  const defaultMonth = now.getMonth() + 1;
  const defaultYear = now.getFullYear();

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (hasSupabaseEnv) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        isAuthenticated = true;
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, role")
          .eq("id", user.id)
          .maybeSingle();

        isStaff = isLabgAdminRole(profile?.role);

        if (isStaff) {
          const [compRes, pointsRes, profilesRes, teamsRes] =
            await Promise.all([
              supabase
                .from("competitions")
                .select("*, game:games(id, title, cover_url)")
                .order("year", { ascending: false })
                .order("month", { ascending: false })
                .order("created_at", { ascending: false }),
              supabase
                .from("ranking_points")
                .select(
                  "*, profile:profiles(id, username, full_name, avatar_url, avatar_preset, neighborhood), team:teams(id, name, avatar_url)"
                )
                .order("placement", { ascending: true, nullsFirst: false })
                .order("points", { ascending: false }),
              supabase
                .from("profiles")
                .select(
                  "id, username, full_name, avatar_url, avatar_preset, neighborhood, role"
                )
                .order("username", { ascending: true }),
              supabase
                .from("teams")
                .select("id, name, avatar_url, captain_id")
                .order("name", { ascending: true }),
            ]);

          competitions = (compRes.data ?? []) as AdminCompetitionItem[];
          rankingPoints = (pointsRes.data ?? []) as AdminRankingPointItem[];
          profiles = (profilesRes.data ?? []) as AdminProfileOption[];
          teams = (teamsRes.data ?? []) as AdminTeamOption[];
        }
      }
    } catch {
      // Mantém estado padrão seguro
    }
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="border-destructive/30">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
              <ShieldAlert className="size-6" />
            </div>
            <CardTitle className="text-xl">Acesso Restrito</CardTitle>
            <CardDescription>
              {isAuthenticated
                ? "Esta área é exclusiva para organizadores e administradores do BG Manaus responsáveis pelo lançamento de etapas e pontuações do Ranking Oficial da LABG."
                : "Você precisa estar autenticado com uma conta de organizador ou administrador para acessar o painel de competições da LABG."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-2">
            {!isAuthenticated && (
              <Link
                href="/login"
                className={buttonVariants({ variant: "default" })}
              >
                Fazer Login
              </Link>
            )}
            <Link
              href="/ranking"
              className={buttonVariants({ variant: "outline" })}
            >
              Voltar para o Ranking
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <AdminCompeticoesClient
      competitions={competitions}
      rankingPoints={rankingPoints}
      profiles={profiles}
      teams={teams}
      defaultMonth={defaultMonth}
      defaultYear={defaultYear}
    />
  );
}
