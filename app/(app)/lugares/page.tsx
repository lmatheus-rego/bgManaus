import type { Metadata } from "next";
import { isLabgAdminRole } from "@/lib/constants/manaus";
import { getCurrentUserAndProfile } from "@/lib/supabase/profile";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { Venue } from "@/types/database";
import { VenuesBoard } from "@/components/lugares/venues-board";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lugares e Luderias",
  description:
    "Luderias, lojas, aluguel de jogos e espaços para Board Games & RPG no Mesa Aberta Manaus.",
};

interface LugaresPageProps {
  searchParams: Promise<{
    q?: string;
  }>;
}

export default async function LugaresPage({ searchParams }: LugaresPageProps) {
  const params = await searchParams;
  const initialSearch = params.q?.trim() ?? "";

  let venues: Venue[] = [];
  let myRequests: Venue[] = [];
  let currentUserId: string | null = null;
  let isAdmin = false;
  let pendingCount = 0;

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

      currentUserId = user?.id ?? null;
      isAdmin = isLabgAdminRole(profile?.role);

      const adminDb = isAdmin ? (createAdminClient() ?? supabase) : supabase;

      const [approvedRes, ownRes, pendingCountRes] = await Promise.all([
        supabase
          .from("venues")
          .select("*")
          .eq("status", "approved")
          .order("name", { ascending: true }),
        user
          ? supabase
              .from("venues")
              .select("*")
              .eq("submitted_by", user.id)
              .in("status", ["pending", "rejected"])
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [] as Venue[] }),
        isAdmin
          ? adminDb
              .from("venues")
              .select("id", { count: "exact", head: true })
              .eq("status", "pending")
          : Promise.resolve({ count: 0 }),
      ]);

      venues = approvedRes.data ?? [];
      myRequests = ownRes.data ?? [];
      pendingCount = pendingCountRes.count ?? 0;
    } catch {
      // Degradação graciosa se não houver conexão válida
    }
  }

  return (
    <VenuesBoard
      venues={venues}
      myRequests={myRequests}
      currentUserId={currentUserId}
      isAdmin={isAdmin}
      pendingCount={pendingCount}
      initialSearch={initialSearch}
    />
  );
}
