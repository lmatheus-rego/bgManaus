import type { Metadata } from "next";
import { isLabgAdminRole } from "@/lib/constants/manaus";
import { createClient } from "@/lib/supabase/server";
import {
  EventsBoard,
  type CommunityEventWithOrganizer,
} from "@/components/eventos/events-board";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Eventos de Board Games & RPG",
  description:
    "Agenda de encontrões, sessões de RPG e torneios em Manaus/AM no Mesa Aberta Manaus.",
};

export default async function EventosPage() {
  let events: CommunityEventWithOrganizer[] = [];
  let currentUserId: string | null = null;
  let isStaff = false;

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

      currentUserId = user?.id ?? null;

      const [profileRes, eventsRes] = await Promise.all([
        user
          ? supabase
              .from("profiles")
              .select("id, role")
              .eq("id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("events")
          .select(
            "*, organizer:profiles!events_organizer_id_fkey(id, username, full_name, avatar_url, neighborhood, role)"
          )
          .order("event_date", { ascending: true }),
      ]);

      events = (eventsRes.data ?? []) as CommunityEventWithOrganizer[];
      isStaff = isLabgAdminRole(profileRes.data?.role);
    } catch {
      // Degradação graciosa se não houver conexão válida
    }
  }

  return (
    <EventsBoard
      events={events}
      currentUserId={currentUserId}
      isStaff={isStaff}
      initialNowIso={new Date().toISOString()}
    />
  );
}
