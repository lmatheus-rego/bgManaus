import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { isLabgAdminRole } from "@/lib/constants/manaus";
import { getCurrentUserAndProfile } from "@/lib/supabase/profile";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AdminVenuesClient,
  type AdminVenueItem,
} from "@/components/lugares/admin-venues-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Lugares em Manaus",
  description:
    "Painel exclusivo de administradores para moderar e publicar lugares de board games em Manaus.",
};

export default async function AdminLugaresPage() {
  let isAuthenticated = false;
  let isAdmin = false;
  let currentUserId = "";
  let venues: AdminVenueItem[] = [];

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (hasSupabaseEnv) {
    try {
      const [{ user, profile }, supabase] = await Promise.all([
        getCurrentUserAndProfile(),
        createClient(),
      ]);

      if (user) {
        isAuthenticated = true;
        currentUserId = user.id;
        isAdmin = isLabgAdminRole(profile?.role);

        if (isAdmin) {
          const adminDb = createAdminClient() ?? supabase;
          const { data } = await adminDb
            .from("venues")
            .select(
              "*, submitter:profiles!venues_submitted_by_fkey(id, username, full_name, avatar_url, avatar_preset)"
            )
            .order("created_at", { ascending: false });

          venues = (data ?? []) as AdminVenueItem[];
        }
      }
    } catch {
      // Mantém estado padrão seguro
    }
  }

  if (!isAdmin) {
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
                ? "Esta área é exclusiva para administradores do BG Manaus responsáveis pela moderação da vitrine de lugares."
                : "Você precisa entrar com uma conta de administrador para moderar os lugares em Manaus."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-2">
            {!isAuthenticated && (
              <Link
                href="/login?redirect=/admin/lugares"
                className={buttonVariants({ variant: "default" })}
              >
                Fazer Login
              </Link>
            )}
            <Link
              href="/lugares"
              className={buttonVariants({ variant: "outline" })}
            >
              Voltar para Lugares
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <AdminVenuesClient venues={venues} currentUserId={currentUserId} />;
}
