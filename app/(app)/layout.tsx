import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUserAndProfile } from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";
import type { NotificationItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await getCurrentUserAndProfile();

  let initialNotifications: NotificationItem[] = [];
  if (user) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      initialNotifications = (data ?? []) as NotificationItem[];
    } catch {
      initialNotifications = [];
    }
  }

  return (
    <AppShell
      profile={profile}
      isAuthenticated={Boolean(user)}
      userId={user?.id ?? null}
      fallbackEmail={user?.email ?? null}
      initialNotifications={initialNotifications}
    >
      {children}
    </AppShell>
  );
}
