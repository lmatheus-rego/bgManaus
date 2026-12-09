import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadProfileDetails } from "@/components/perfil/load-profile-data";
import { ProfileView } from "@/components/perfil/profile-view";
import {
  getCurrentUserAndProfile,
  getMyPrivateAddress,
} from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface PublicProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username);
  return {
    title: `@${cleanUsername}`,
    description: `Perfil e ludoteca de @${cleanUsername} no Mesa Aberta Manaus (Board Games & RPG).`,
  };
}

export default async function PublicProfilePage({
  params,
}: PublicProfilePageProps) {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username).trim();

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv || !cleanUsername) {
    notFound();
  }

  const supabase = await createClient();

  const [{ data: profile }, currentAuth] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("username", cleanUsername)
      .maybeSingle(),
    getCurrentUserAndProfile(),
  ]);

  if (!profile) {
    notFound();
  }

  const isOwnProfile = Boolean(
    currentAuth.user && currentAuth.user.id === profile.id
  );
  const [details, defaultAddress] = await Promise.all([
    loadProfileDetails(profile.id),
    isOwnProfile ? getMyPrivateAddress(profile.id) : Promise.resolve(null),
  ]);

  return (
    <ProfileView
      profile={profile}
      userGames={details.userGames}
      teams={details.teams}
      annualRanking={details.annualRanking}
      currentYear={details.currentYear}
      isOwnProfile={isOwnProfile}
      defaultAddress={defaultAddress}
      playStats={details.playStats}
    />
  );
}
