import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUserAndProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await getCurrentUserAndProfile();

  return (
    <AppShell
      profile={profile}
      isAuthenticated={Boolean(user)}
      fallbackEmail={user?.email ?? null}
    >
      {children}
    </AppShell>
  );
}
