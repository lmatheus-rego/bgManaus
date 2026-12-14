import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InboxClient } from "@/components/bazar/inbox-client";
import type { InboxThread, InboxThreadListing } from "@/components/bazar/types";
import { createClient } from "@/lib/supabase/server";
import type { Game, Message, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mensagens",
  description:
    "Caixa de entrada para conversas diretas e negociações privadas no Bazar de Manaus.",
};

interface MensagensPageProps {
  searchParams: Promise<{
    user?: string;
    listing?: string;
  }>;
}

export default async function MensagensPage({
  searchParams,
}: MensagensPageProps) {
  const params = await searchParams;
  const requestedUserId =
    typeof params.user === "string" ? params.user : undefined;
  const requestedListingId =
    typeof params.listing === "string" ? params.listing : undefined;

  const redirectParams = new URLSearchParams();
  if (requestedUserId) redirectParams.set("user", requestedUserId);
  if (requestedListingId) redirectParams.set("listing", requestedListingId);
  const redirectQuery = redirectParams.toString();
  const redirectTarget = redirectQuery
    ? `/mensagens?${redirectQuery}`
    : "/mensagens";

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!hasSupabaseEnv) {
    redirect(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
  }

  const { data: rawMessages } = await supabase
    .from("messages")
    .select("*")
    .is("table_id", null)
    .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .order("created_at", { ascending: true });

  const messages: Message[] = rawMessages ?? [];

  const profileIds = new Set<string>();
  const userGameIds = new Set<string>();

  for (const msg of messages) {
    const otherId =
      msg.sender_id === user.id ? msg.recipient_id : msg.sender_id;
    if (otherId) profileIds.add(otherId);
    if (msg.user_game_id) userGameIds.add(msg.user_game_id);
  }

  if (requestedUserId && requestedUserId !== user.id) {
    profileIds.add(requestedUserId);
  }
  if (requestedListingId) {
    userGameIds.add(requestedListingId);
  }

  const profileMap = new Map<string, Profile>();
  if (profileIds.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .in("id", Array.from(profileIds));

    for (const p of profiles ?? []) {
      profileMap.set(p.id, p);
    }
  }

  const listingMap = new Map<string, InboxThreadListing>();
  if (userGameIds.size > 0) {
    const { data: listings } = await supabase
      .from("user_games")
      .select("id, listing_type, price, condition, photos, games(*)")
      .in("id", Array.from(userGameIds));

    for (const row of listings ?? []) {
      listingMap.set(row.id, {
        id: row.id,
        listing_type: row.listing_type,
        price: row.price,
        condition: row.condition,
        photos: row.photos,
        game: (row.games as Game | null) ?? null,
      });
    }
  }

  const threadBuckets = new Map<
    string,
    {
      otherUser: Profile;
      userGameId: string | null;
      listing: InboxThreadListing | null;
      messages: Message[];
    }
  >();

  for (const msg of messages) {
    const otherId =
      msg.sender_id === user.id ? msg.recipient_id : msg.sender_id;
    if (!otherId) continue;

    const otherUser = profileMap.get(otherId);
    if (!otherUser) continue;

    const userGameId = msg.user_game_id ?? null;
    const threadKey = `${otherId}::${userGameId ?? "direct"}`;

    let bucket = threadBuckets.get(threadKey);
    if (!bucket) {
      bucket = {
        otherUser,
        userGameId,
        listing: userGameId ? (listingMap.get(userGameId) ?? null) : null,
        messages: [],
      };
      threadBuckets.set(threadKey, bucket);
    }

    bucket.messages.push(msg);
  }

  let initialActiveThreadKey: string | null = null;
  if (requestedUserId && requestedUserId !== user.id) {
    const candidateKey = `${requestedUserId}::${requestedListingId ?? "direct"}`;
    const otherUser = profileMap.get(requestedUserId);

    if (otherUser) {
      initialActiveThreadKey = candidateKey;
      if (!threadBuckets.has(candidateKey)) {
        const placeholderMessage: Message = {
          id: "",
          sender_id: user.id,
          recipient_id: requestedUserId,
          table_id: null,
          user_game_id: requestedListingId ?? null,
          content: "",
          created_at: new Date().toISOString(),
        };

        threadBuckets.set(candidateKey, {
          otherUser,
          userGameId: requestedListingId ?? null,
          listing: requestedListingId
            ? (listingMap.get(requestedListingId) ?? null)
            : null,
          messages: [placeholderMessage],
        });
      }
    }
  }

  const initialThreads: InboxThread[] = Array.from(threadBuckets.entries())
    .map(([threadKey, bucket]) => ({
      threadKey,
      otherUser: bucket.otherUser,
      userGameId: bucket.userGameId,
      listing: bucket.listing,
      messages: bucket.messages,
      lastMessage: bucket.messages[bucket.messages.length - 1],
    }))
    .sort(
      (a, b) =>
        new Date(b.lastMessage.created_at).getTime() -
        new Date(a.lastMessage.created_at).getTime()
    );

  return (
    <InboxClient
      initialThreads={initialThreads}
      currentUserId={user.id}
      initialActiveThreadKey={initialActiveThreadKey}
    />
  );
}
