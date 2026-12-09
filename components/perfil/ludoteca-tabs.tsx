"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Clock,
  Dice5,
  ExternalLink,
  Heart,
  Loader2,
  Package,
  Scale,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  addGameToLudotecaAction,
  removeUserGameAction,
  toggleUserGameFlagAction,
} from "@/actions/perfil";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatBRL, LISTING_TYPE_LABELS } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { Game } from "@/types/database";
import {
  ImportCollectionDialog,
  type LudopediaConnectionSummary,
} from "./import-collection-dialog";
import type { UserGameWithGame } from "./types";

interface LudotecaTabsProps {
  userGames: UserGameWithGame[];
  isOwnProfile: boolean;
  ludopediaOAuthEnabled?: boolean;
  ludopediaConnection?: LudopediaConnectionSummary | null;
}

type LudotecaTabValue = "owned" | "want_to_play" | "favorite" | "listings";
type AddFlagValue = "owned" | "want_to_play" | "favorite";

const ADD_FLAG_LABELS: Record<AddFlagValue, string> = {
  owned: "Tenho na Coleção",
  want_to_play: "Quero Jogar",
  favorite: "Favorito",
};

export function LudotecaTabs({
  userGames,
  isOwnProfile,
  ludopediaOAuthEnabled = false,
  ludopediaConnection = null,
}: LudotecaTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<LudotecaTabValue>("owned");
  const [addTarget, setAddTarget] = useState<AddFlagValue>("owned");
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [isAdding, startAdding] = useTransition();
  const [, startMutating] = useTransition();

  const ownedGames = useMemo(
    () => userGames.filter((item) => item.is_owned),
    [userGames]
  );
  const wishlistGames = useMemo(
    () => userGames.filter((item) => item.want_to_play),
    [userGames]
  );
  const favoriteGames = useMemo(
    () => userGames.filter((item) => item.is_favorite),
    [userGames]
  );
  const listedGames = useMemo(
    () => userGames.filter((item) => item.listing_type !== "none"),
    [userGames]
  );

  // Jogos já marcados na categoria atual de adição rápida
  const alreadyFlaggedIds = useMemo(() => {
    return userGames
      .filter((item) => {
        if (addTarget === "owned") return item.is_owned;
        if (addTarget === "want_to_play") return item.want_to_play;
        return item.is_favorite;
      })
      .map((item) => item.game_id);
  }, [userGames, addTarget]);

  function handleTabChange(value: string | number | null) {
    if (typeof value !== "string") return;
    const nextTab = value as LudotecaTabValue;
    setActiveTab(nextTab);
    if (
      nextTab === "owned" ||
      nextTab === "want_to_play" ||
      nextTab === "favorite"
    ) {
      setAddTarget(nextTab);
    }
  }

  function handleQuickAddGame(game: Game) {
    startAdding(async () => {
      const result = await addGameToLudotecaAction({
        gameId: game.id,
        flag: addTarget,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        `"${game.title}" adicionado em ${ADD_FLAG_LABELS[addTarget]}!`
      );
      setActiveTab(addTarget);
      router.refresh();
    });
  }

  function handleToggleFlag(
    item: UserGameWithGame,
    field: "is_owned" | "want_to_play" | "is_favorite",
    nextValue: boolean
  ) {
    const key = `${item.id}:${field}`;
    setPendingKey(key);
    startMutating(async () => {
      try {
        const result = await toggleUserGameFlagAction({
          userGameId: item.id,
          field,
          value: nextValue,
        });

        if (!result.success) {
          toast.error(result.error);
          return;
        }

        const labelMap: Record<typeof field, string> = {
          is_owned: nextValue
            ? "Marcado na coleção"
            : "Removido da coleção",
          want_to_play: nextValue
            ? "Adicionado em Quero Jogar"
            : "Removido de Quero Jogar",
          is_favorite: nextValue
            ? "Marcado como favorito"
            : "Desmarcado dos favoritos",
        };
        toast.success(labelMap[field]);
        router.refresh();
      } finally {
        setPendingKey(null);
      }
    });
  }

  function handleRemoveItem(item: UserGameWithGame) {
    const key = `${item.id}:remove`;
    setPendingKey(key);
    startMutating(async () => {
      try {
        const result = await removeUserGameAction(item.id);
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success(result.data.message);
        router.refresh();
      } finally {
        setPendingKey(null);
      }
    });
  }

  function renderGameGrid(
    items: UserGameWithGame[],
    emptyTitle: string,
    emptyDescription: string,
    isListingsTab = false
  ) {
    if (items.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            {isListingsTab ? (
              <ShoppingBag className="size-6" />
            ) : (
              <Dice5 className="size-6" />
            )}
          </div>
          <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {emptyDescription}
          </p>
          {isListingsTab && isOwnProfile && (
            <Link
              href="/bazar"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "mt-4 gap-1.5"
              )}
            >
              <ShoppingBag className="size-3.5" />
              Ir para o Bazar Manauara
            </Link>
          )}
        </div>
      );
    }

    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const game = item.game;
          if (!game) return null;

          const itemPhotos = item.photos ?? [];
          const gameMechanics = game.mechanics ?? [];
          const displayCover =
            isListingsTab && itemPhotos.length > 0
              ? itemPhotos[0]
              : game.cover_url;
          const isRemoving = pendingKey === `${item.id}:remove`;

          return (
            <Card
              key={item.id}
              className="flex flex-col justify-between transition-shadow hover:shadow-sm"
            >
              <CardContent className="flex flex-col gap-3 pt-4">
                <div className="flex items-start gap-3">
                  <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                    {displayCover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={displayCover}
                        alt={game.title}
                        className="size-full object-contain"
                      />
                    ) : (
                      <Dice5 className="size-6 text-muted-foreground" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                      {game.title}
                    </h3>
                    {game.original_title &&
                      game.original_title !== game.title && (
                        <p className="truncate text-xs text-muted-foreground">
                          {game.original_title}
                        </p>
                      )}

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                      {(game.min_players || game.max_players) && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3" />
                          {game.min_players ?? "?"}–{game.max_players ?? "?"}
                        </span>
                      )}
                      {game.playtime_minutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          {game.playtime_minutes} min
                        </span>
                      )}
                      {game.weight && (
                        <span className="inline-flex items-center gap-1">
                          <Scale className="size-3" />
                          {Number(game.weight).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Mecânicas */}
                {gameMechanics.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {gameMechanics.slice(0, 3).map((mech) => (
                      <Badge
                        key={mech}
                        variant="secondary"
                        className="text-[11px] font-normal"
                      >
                        {mech}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Detalhes do anúncio no Bazar */}
                {item.listing_type !== "none" && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge className="bg-amber-500 text-stone-950 hover:bg-amber-500">
                        {LISTING_TYPE_LABELS[item.listing_type]}
                      </Badge>
                      {(item.listing_type === "sale" ||
                        item.listing_type === "both") && (
                        <span className="font-bold text-foreground">
                          {formatBRL(item.price)}
                        </span>
                      )}
                    </div>
                    {item.condition && (
                      <p className="mt-1.5 text-muted-foreground">
                        Estado:{" "}
                        <span className="font-medium text-foreground">
                          {item.condition}
                        </span>
                      </p>
                    )}
                    {item.description && (
                      <p className="mt-1 line-clamp-2 text-muted-foreground">
                        {item.description}
                      </p>
                    )}
                    <div className="mt-2">
                      <Link
                        href="/bazar"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        Ver anúncio no Bazar
                        <ExternalLink className="size-3" />
                      </Link>
                    </div>
                  </div>
                )}

                {/* Ações do dono do perfil */}
                {isOwnProfile && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border pt-2.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        type="button"
                        size="xs"
                        variant={item.is_owned ? "default" : "outline"}
                        disabled={pendingKey === `${item.id}:is_owned`}
                        onClick={() =>
                          handleToggleFlag(item, "is_owned", !item.is_owned)
                        }
                        className="gap-1"
                        title="Alternar Tenho na Coleção"
                      >
                        {pendingKey === `${item.id}:is_owned` ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Check className="size-3" />
                        )}
                        Tenho
                      </Button>

                      <Button
                        type="button"
                        size="xs"
                        variant={item.want_to_play ? "secondary" : "outline"}
                        disabled={pendingKey === `${item.id}:want_to_play`}
                        onClick={() =>
                          handleToggleFlag(
                            item,
                            "want_to_play",
                            !item.want_to_play
                          )
                        }
                        className={cn(
                          "gap-1",
                          item.want_to_play &&
                            "border-primary/40 bg-primary/10 text-primary"
                        )}
                        title="Alternar Quero Jogar"
                      >
                        {pendingKey === `${item.id}:want_to_play` ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <BookmarkPlus className="size-3" />
                        )}
                        Quero Jogar
                      </Button>

                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={pendingKey === `${item.id}:is_favorite`}
                        onClick={() =>
                          handleToggleFlag(
                            item,
                            "is_favorite",
                            !item.is_favorite
                          )
                        }
                        className={cn(
                          "gap-1",
                          item.is_favorite &&
                            "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25"
                        )}
                        title="Alternar Favorito"
                      >
                        {pendingKey === `${item.id}:is_favorite` ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Heart
                            className={cn(
                              "size-3",
                              item.is_favorite && "fill-current"
                            )}
                          />
                        )}
                        Favorito
                      </Button>
                    </div>

                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={isRemoving}
                      onClick={() => handleRemoveItem(item)}
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      title="Remover da ludoteca"
                    >
                      {isRemoving ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                      <span className="sr-only">Remover da ludoteca</span>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Ludoteca
          </h2>
          <p className="text-sm text-muted-foreground">
            {isOwnProfile
              ? "Gerencie sua coleção, importe sua lista da Ludopedia, defina favoritos e anúncios."
              : "Jogos da coleção, lista de desejos, favoritos e anúncios disponíveis."}
          </p>
        </div>

        {isOwnProfile && (
          <ImportCollectionDialog
            ludopediaOAuthEnabled={ludopediaOAuthEnabled}
            ludopediaConnection={ludopediaConnection}
          />
        )}
      </div>

      {/* Campo rápido de busca e adição (somente dono do perfil) */}
      {isOwnProfile && (
        <Card className="overflow-visible border-primary/20 bg-card">
          <CardContent className="space-y-3 pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Sparkles className="size-4 text-primary" />
                Adicionar jogo rapidamente à ludoteca
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["owned", "want_to_play", "favorite"] as const).map(
                  (flagOption) => (
                    <button
                      key={flagOption}
                      type="button"
                      onClick={() => setAddTarget(flagOption)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                        addTarget === flagOption
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      + {ADD_FLAG_LABELS[flagOption]}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <GameSearchCombobox
                onSelect={handleQuickAddGame}
                selectedGameIds={alreadyFlaggedIds}
                disabled={isAdding}
                placeholder={`Buscar jogo para adicionar em "${ADD_FLAG_LABELS[addTarget]}"...`}
              />
              {isAdding && (
                <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Abas da Ludoteca */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/70 p-1">
          <TabsTrigger value="owned" className="gap-1.5 px-3 py-1.5">
            <Package className="size-3.5" />
            <span>Tenho na Coleção</span>
            <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
              {ownedGames.length}
            </Badge>
          </TabsTrigger>

          <TabsTrigger value="want_to_play" className="gap-1.5 px-3 py-1.5">
            <BookmarkPlus className="size-3.5" />
            <span>Quero Jogar (Wishlist)</span>
            <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
              {wishlistGames.length}
            </Badge>
          </TabsTrigger>

          <TabsTrigger value="favorite" className="gap-1.5 px-3 py-1.5">
            <Heart className="size-3.5" />
            <span>Jogos Favoritos</span>
            <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
              {favoriteGames.length}
            </Badge>
          </TabsTrigger>

          <TabsTrigger value="listings" className="gap-1.5 px-3 py-1.5">
            <ShoppingBag className="size-3.5" />
            <span>Meus Anúncios</span>
            <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
              {listedGames.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="owned" className="mt-4">
          {renderGameGrid(
            ownedGames,
            "Nenhum jogo na coleção ainda",
            isOwnProfile
              ? "Use a busca acima para cadastrar os board games e RPGs da sua estante."
              : "Este jogador ainda não adicionou jogos à coleção."
          )}
        </TabsContent>

        <TabsContent value="want_to_play" className="mt-4">
          {renderGameGrid(
            wishlistGames,
            "Lista de desejos vazia",
            isOwnProfile
              ? "Adicione títulos que você tem curiosidade de conhecer nas mesas de Manaus."
              : "Este jogador ainda não listou jogos que deseja jogar."
          )}
        </TabsContent>

        <TabsContent value="favorite" className="mt-4">
          {renderGameGrid(
            favoriteGames,
            "Nenhum jogo favorito marcado",
            isOwnProfile
              ? "Destaque aqueles jogos que sempre rendem partidas memoráveis."
              : "Este jogador ainda não destacou seus jogos favoritos."
          )}
        </TabsContent>

        <TabsContent value="listings" className="mt-4">
          {renderGameGrid(
            listedGames,
            "Nenhum anúncio ativo no Bazar",
            isOwnProfile
              ? "Quando você anunciar um jogo para venda ou troca no Bazar Manauara, ele aparecerá aqui."
              : "Este jogador não possui jogos anunciados para venda ou troca no momento.",
            true
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}
