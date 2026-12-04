import type { Metadata } from "next";
import { BazarCatalog } from "@/components/bazar/bazar-catalog";
import type { BazarListing } from "@/components/bazar/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bazar de Usados | BG Manaus",
  description:
    "Compre, venda ou troque jogos de tabuleiro usados com outros jogadores de Manaus/AM.",
};

export default async function BazarPage() {
  let currentUserId: string | null = null;
  let listings: BazarListing[] = [];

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

      const { data, error } = await supabase
        .from("user_games")
        .select("*, games(*), profiles(*)")
        .neq("listing_type", "none")
        .order("updated_at", { ascending: false });

      if (!error && data) {
        listings = data.flatMap((row): BazarListing[] => {
          const game = row.games;
          const seller = row.profiles;
          if (!game || !seller || row.listing_type === "none") {
            return [];
          }

          return [
            {
              id: row.id,
              user_id: row.user_id,
              game_id: row.game_id,
              is_owned: row.is_owned,
              is_favorite: row.is_favorite,
              want_to_play: row.want_to_play,
              listing_type: row.listing_type,
              price: row.price,
              condition: row.condition,
              description: row.description,
              photos: row.photos,
              updated_at: row.updated_at,
              game,
              seller,
            },
          ];
        });
      }
    } catch {
      // Falha silenciosa para manter a página resiliente em build/preview sem .env
    }
  }

  return <BazarCatalog listings={listings} currentUserId={currentUserId} />;
}
