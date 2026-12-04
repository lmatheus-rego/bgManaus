"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dice5,
  Eye,
  FilterX,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { removeListingAction } from "@/actions/bazar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GAME_CONDITIONS,
  LISTING_TYPE_LABELS,
  LISTING_TYPE_OPTIONS,
  MANAUS_NEIGHBORHOODS,
  formatBRL,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import { CreateListingDialog } from "./create-listing-dialog";
import { NegotiateDialog } from "./negotiate-dialog";
import type { BazarListing } from "./types";

interface BazarCatalogProps {
  listings: BazarListing[];
  currentUserId: string | null;
}

const TYPE_FILTER_LABELS: Record<string, string> = {
  all: "Todos os tipos",
  sale: "Venda",
  trade: "Troca",
  both: "Venda ou Troca",
};

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "BG"
  );
}

export function BazarCatalog({ listings, currentUserId }: BazarCatalogProps) {
  const router = useRouter();

  // Filtros
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<string>("all");
  const [conditionFilter, setConditionFilter] = useState<string>("all");

  // Modais
  const [createOpen, setCreateOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<BazarListing | null>(
    null
  );
  const [negotiateListing, setNegotiateListing] = useState<BazarListing | null>(
    null
  );
  const [detailsListing, setDetailsListing] = useState<BazarListing | null>(
    null
  );
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [confirmRemoveListing, setConfirmRemoveListing] =
    useState<BazarListing | null>(null);
  const [isRemoving, startRemoving] = useTransition();

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return listings.filter((item) => {
      if (typeFilter !== "all" && item.listing_type !== typeFilter) {
        return false;
      }

      if (
        neighborhoodFilter !== "all" &&
        item.seller.neighborhood !== neighborhoodFilter
      ) {
        return false;
      }

      if (conditionFilter !== "all" && item.condition !== conditionFilter) {
        return false;
      }

      if (q) {
        const titleMatch = item.game.title.toLowerCase().includes(q);
        const originalMatch = (item.game.original_title ?? "")
          .toLowerCase()
          .includes(q);
        const descMatch = (item.description ?? "").toLowerCase().includes(q);
        const sellerMatch = item.seller.username.toLowerCase().includes(q);
        if (!titleMatch && !originalMatch && !descMatch && !sellerMatch) {
          return false;
        }
      }

      return true;
    });
  }, [listings, searchQuery, typeFilter, neighborhoodFilter, conditionFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    typeFilter !== "all" ||
    neighborhoodFilter !== "all" ||
    conditionFilter !== "all";

  function clearFilters() {
    setSearchQuery("");
    setTypeFilter("all");
    setNeighborhoodFilter("all");
    setConditionFilter("all");
  }

  function handleOpenCreate() {
    if (!currentUserId) {
      toast.info("Entre na sua conta para anunciar um jogo no bazar.");
      router.push("/login?redirect=/bazar");
      return;
    }
    setEditingListing(null);
    setCreateOpen(true);
  }

  function handleOpenEdit(listing: BazarListing) {
    setEditingListing(listing);
    setCreateOpen(true);
  }

  function handleOpenNegotiate(listing: BazarListing) {
    if (!currentUserId) {
      toast.info("Faça login para negociar com o anunciante.");
      router.push("/login?redirect=/bazar");
      return;
    }
    setNegotiateListing(listing);
  }

  function handleOpenDetails(listing: BazarListing) {
    setActivePhotoIndex(0);
    setDetailsListing(listing);
  }

  function handleConfirmRemove() {
    if (!confirmRemoveListing) return;
    const target = confirmRemoveListing;

    startRemoving(async () => {
      const result = await removeListingAction(target.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(`Anúncio de "${target.game.title}" encerrado.`);
      setConfirmRemoveListing(null);
      if (detailsListing?.id === target.id) {
        setDetailsListing(null);
      }
      router.refresh();
    });
  }

  // Galeria do modal de detalhes
  const detailsGallery = useMemo(() => {
    if (!detailsListing) return [];
    if (detailsListing.photos.length > 0) return detailsListing.photos;
    if (detailsListing.game.cover_url) return [detailsListing.game.cover_url];
    return [];
  }, [detailsListing]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Página */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <ShoppingBag className="size-3.5" />
              Bazar da Comunidade • Manaus/AM
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Bazar de Usados
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Compre, venda ou troque jogos de tabuleiro diretamente com outros
              jogadores de Manaus, combinando a entrega por bairro sem frete
              caro.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {currentUserId && (
              <Link
                href="/mensagens"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <MessageSquare className="size-4 text-primary" />
                Minhas Negociações
              </Link>
            )}
            <Button size="lg" onClick={handleOpenCreate} className="gap-1.5">
              <Plus className="size-4" />
              Anunciar Jogo
            </Button>
          </div>
        </div>
      </section>

      {/* Barra de Filtros */}
      <section
        aria-label="Filtros do Bazar"
        className="rounded-xl border border-border bg-card p-4 shadow-xs"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar por jogo, descrição ou @usuário..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              value={typeFilter}
              onValueChange={(value) => {
                if (value) setTypeFilter(value);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tipo">
                  {(val: string | null) =>
                    val ? (TYPE_FILTER_LABELS[val] ?? val) : "Todos os tipos"
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                {LISTING_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              value={neighborhoodFilter}
              onValueChange={(value) => {
                if (value) setNeighborhoodFilter(value);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Bairro">
                  {(val: string | null) =>
                    !val || val === "all" ? "Todos os bairros" : val
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os bairros</SelectItem>
                {MANAUS_NEIGHBORHOODS.map((bairro) => (
                  <SelectItem key={bairro} value={bairro}>
                    {bairro}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={conditionFilter}
              onValueChange={(value) => {
                if (value) setConditionFilter(value);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Conservação">
                  {(val: string | null) =>
                    !val || val === "all" ? "Qualquer estado" : val
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Qualquer estado</SelectItem>
                {GAME_CONDITIONS.map((cond) => (
                  <SelectItem key={cond} value={cond}>
                    {cond}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>
            Exibindo{" "}
            <strong className="font-semibold text-foreground">
              {filteredListings.length}
            </strong>{" "}
            {filteredListings.length === 1
              ? "anúncio ativo"
              : "anúncios ativos"}
            {hasActiveFilters ? ` (de ${listings.length} no total)` : ""}
          </span>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={clearFilters}
              className="gap-1 text-primary hover:text-primary"
            >
              <FilterX className="size-3.5" />
              Limpar filtros
            </Button>
          )}
        </div>
      </section>

      {/* Grade da Vitrine */}
      {filteredListings.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShoppingBag className="size-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            {hasActiveFilters
              ? "Nenhum jogo encontrado com esses filtros"
              : "O bazar ainda está sem anúncios ativos"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasActiveFilters
              ? "Tente ajustar o bairro, o tipo de negociação ou limpar os filtros para ver mais opções em Manaus."
              : "Tem algum jogo parado na estante? Seja o primeiro a anunciar para venda ou troca!"}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Limpar filtros
              </Button>
            ) : (
              <Button onClick={handleOpenCreate}>
                <Plus className="size-4" />
                Anunciar Meu Primeiro Jogo
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredListings.map((listing) => {
            const isOwner = currentUserId === listing.user_id;
            const realPhotoCount = listing.photos.length;
            const displayImage =
              listing.photos[0] || listing.game.cover_url || null;
            const sellerName =
              listing.seller.full_name || listing.seller.username;

            return (
              <Card
                key={listing.id}
                className="flex flex-col justify-between gap-3 border-border pt-0 transition-shadow hover:shadow-md"
              >
                {/* Imagem principal com badges */}
                <div>
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(listing)}
                    className="group relative block aspect-[4/3] w-full overflow-hidden bg-muted text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label={`Ver fotos e detalhes de ${listing.game.title}`}
                  >
                    {displayImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={displayImage}
                        alt={listing.game.title}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Dice5 className="size-10 opacity-60" />
                        <span className="text-xs">Sem imagem</span>
                      </div>
                    )}

                    {/* Tipo de anúncio (topo esquerda) */}
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                      <Badge
                        className={cn(
                          "shadow-xs",
                          listing.listing_type === "trade"
                            ? "bg-amber-600 text-white"
                            : listing.listing_type === "both"
                              ? "bg-amber-500 text-stone-950"
                              : "bg-primary text-primary-foreground"
                        )}
                      >
                        {LISTING_TYPE_LABELS[listing.listing_type]}
                      </Badge>
                      {isOwner && (
                        <Badge
                          variant="secondary"
                          className="bg-card/90 text-foreground shadow-xs backdrop-blur-xs"
                        >
                          Seu anúncio
                        </Badge>
                      )}
                    </div>

                    {/* Indicador de fotos reais (topo direita) */}
                    <div className="absolute top-2.5 right-2.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                        <Camera className="size-3" />
                        {realPhotoCount > 0
                          ? `${realPhotoCount} ${realPhotoCount === 1 ? "foto" : "fotos"}`
                          : "Capa"}
                      </span>
                    </div>

                    {/* Ver detalhes hover hint */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-end bg-gradient-to-t from-black/60 via-black/15 to-transparent p-2.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-xs backdrop-blur-xs">
                        <Eye className="size-3" />
                        Ver detalhes
                      </span>
                    </div>
                  </button>

                  <CardHeader className="mt-3 gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(listing)}
                        className="line-clamp-2 text-left text-base font-bold leading-snug text-foreground hover:text-primary"
                      >
                        {listing.game.title}
                      </button>

                      {listing.listing_type === "trade" ? (
                        <Badge
                          variant="outline"
                          className="shrink-0 border-amber-500/40 bg-amber-500/15 font-semibold text-amber-300"
                        >
                          Apenas Troca
                        </Badge>
                      ) : (
                        <span className="shrink-0 text-base font-bold text-primary">
                          {formatBRL(listing.price)}
                        </span>
                      )}
                    </div>

                    {/* Specs do jogo */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {(listing.game.min_players ||
                        listing.game.max_players) && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5" />
                          {listing.game.min_players ?? "?"}–
                          {listing.game.max_players ?? "?"} jog.
                        </span>
                      )}
                      {listing.game.playtime_minutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" />
                          {listing.game.playtime_minutes} min
                        </span>
                      )}
                      {listing.game.weight && (
                        <span className="inline-flex items-center gap-1">
                          <Scale className="size-3.5" />
                          Peso {Number(listing.game.weight).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="mt-2 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {listing.condition && (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <Sparkles className="size-3 text-amber-400" />
                          {listing.condition}
                        </Badge>
                      )}
                      <Badge
                        variant="secondary"
                        className="gap-1 text-xs font-normal"
                      >
                        <MapPin className="size-3 text-primary" />
                        {listing.seller.neighborhood}
                      </Badge>
                    </div>

                    {listing.description && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {listing.description}
                      </p>
                    )}

                    {/* Perfil do anunciante */}
                    <div className="flex items-center gap-2 pt-1">
                      <Link
                        href={`/perfil/${listing.seller.username}`}
                        className="group/seller inline-flex min-w-0 items-center gap-2"
                      >
                        <Avatar size="sm">
                          <AvatarImage
                            src={listing.seller.avatar_url ?? undefined}
                            alt={sellerName}
                          />
                          <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                            {getInitials(sellerName)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="truncate text-xs font-medium text-foreground group-hover/seller:text-primary group-hover/seller:underline">
                          @{listing.seller.username}
                        </span>
                      </Link>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="gap-2 bg-muted/40 py-2.5">
                  {isOwner ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-1.5"
                        onClick={() => handleOpenEdit(listing)}
                      >
                        <Pencil className="size-3.5" />
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="flex-1 gap-1.5"
                        onClick={() => setConfirmRemoveListing(listing)}
                      >
                        <Trash2 className="size-3.5" />
                        Encerrar
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenDetails(listing)}
                      >
                        <Eye className="size-3.5" />
                        Detalhes
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1 gap-1.5"
                        onClick={() => handleOpenNegotiate(listing)}
                      >
                        <MessageSquare className="size-3.5" />
                        Negociar
                      </Button>
                    </>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Criar / Editar Anúncio */}
      <CreateListingDialog
        open={createOpen}
        onOpenChange={(isOpen) => {
          setCreateOpen(isOpen);
          if (!isOpen) setEditingListing(null);
        }}
        currentUserId={currentUserId}
        initialListing={editingListing}
      />

      {/* Modal Chat Privado / Negociar */}
      <NegotiateDialog
        open={Boolean(negotiateListing)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setNegotiateListing(null);
        }}
        listing={negotiateListing}
        currentUserId={currentUserId}
      />

      {/* Modal Galeria / Detalhes do Anúncio */}
      <Dialog
        open={Boolean(detailsListing)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDetailsListing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detailsListing && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  <Badge
                    className={cn(
                      detailsListing.listing_type === "trade"
                        ? "bg-amber-600 text-white"
                        : detailsListing.listing_type === "both"
                          ? "bg-amber-500 text-stone-950"
                          : "bg-primary text-primary-foreground"
                    )}
                  >
                    {LISTING_TYPE_LABELS[detailsListing.listing_type]}
                  </Badge>
                  {detailsListing.condition && (
                    <Badge variant="outline">{detailsListing.condition}</Badge>
                  )}
                </div>
                <DialogTitle className="text-xl">
                  {detailsListing.game.title}
                </DialogTitle>
                <DialogDescription>
                  {detailsListing.game.original_title &&
                  detailsListing.game.original_title !==
                    detailsListing.game.title
                    ? `Título original: ${detailsListing.game.original_title}`
                    : "Detalhes e galeria do exemplar anunciado em Manaus."}
                </DialogDescription>
              </DialogHeader>

              {/* Galeria de fotos */}
              <div className="space-y-2.5">
                <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted">
                  {detailsGallery.length > 0 ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          detailsGallery[activePhotoIndex] ?? detailsGallery[0]
                        }
                        alt={detailsListing.game.title}
                        className="size-full bg-black/20 object-contain"
                      />
                      {detailsGallery.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Foto anterior"
                            onClick={() =>
                              setActivePhotoIndex((prev) =>
                                prev === 0 ? detailsGallery.length - 1 : prev - 1
                              )
                            }
                            className="absolute top-1/2 left-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
                          >
                            <ChevronLeft className="size-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Próxima foto"
                            onClick={() =>
                              setActivePhotoIndex((prev) =>
                                prev === detailsGallery.length - 1 ? 0 : prev + 1
                              )
                            }
                            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
                          >
                            <ChevronRight className="size-4" />
                          </button>
                        </>
                      )}
                      <span className="absolute right-2.5 bottom-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-xs text-white">
                        {detailsListing.photos.length > 0
                          ? `Foto real ${activePhotoIndex + 1} de ${detailsGallery.length}`
                          : "Imagem de capa do catálogo"}
                      </span>
                    </>
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                      <Dice5 className="size-10 opacity-50" />
                      <span className="text-xs">
                        Nenhuma foto cadastrada para este exemplar
                      </span>
                    </div>
                  )}
                </div>

                {detailsGallery.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {detailsGallery.map((url, idx) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setActivePhotoIndex(idx)}
                        className={cn(
                          "relative size-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all",
                          activePhotoIndex === idx
                            ? "border-primary ring-2 ring-primary/20"
                            : "border-border opacity-75 hover:opacity-100"
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Miniatura ${idx + 1}`}
                          className="size-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Preço, Specs e Descrição */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Valor</p>
                    <p className="text-xl font-bold text-primary">
                      {detailsListing.listing_type === "trade"
                        ? "Apenas Troca"
                        : formatBRL(detailsListing.price)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {(detailsListing.game.min_players ||
                      detailsListing.game.max_players) && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-4" />
                        {detailsListing.game.min_players ?? "?"}–
                        {detailsListing.game.max_players ?? "?"} jogadores
                      </span>
                    )}
                    {detailsListing.game.playtime_minutes && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-4" />
                        {detailsListing.game.playtime_minutes} min
                      </span>
                    )}
                    {detailsListing.game.weight && (
                      <span className="inline-flex items-center gap-1">
                        <Scale className="size-4" />
                        Peso {Number(detailsListing.game.weight).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Descrição do anunciante
                  </p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                    {detailsListing.description ||
                      "O anunciante não adicionou observações adicionais."}
                  </p>
                </div>

                {/* Card do anunciante */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                  <Link
                    href={`/perfil/${detailsListing.seller.username}`}
                    className="flex min-w-0 items-center gap-3 hover:opacity-85"
                  >
                    <Avatar>
                      <AvatarImage
                        src={detailsListing.seller.avatar_url ?? undefined}
                        alt={
                          detailsListing.seller.full_name ||
                          detailsListing.seller.username
                        }
                      />
                      <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                        {getInitials(
                          detailsListing.seller.full_name ||
                            detailsListing.seller.username
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {detailsListing.seller.full_name ||
                          detailsListing.seller.username}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{detailsListing.seller.username} •{" "}
                        {detailsListing.seller.neighborhood}
                      </p>
                    </div>
                  </Link>
                  <Link
                    href={`/perfil/${detailsListing.seller.username}`}
                    className="shrink-0 text-xs font-medium text-primary hover:underline"
                  >
                    Ver ludoteca
                  </Link>
                </div>
              </div>

              <DialogFooter>
                {currentUserId === detailsListing.user_id ? (
                  <>
                    <Button
                      variant="destructive"
                      onClick={() => setConfirmRemoveListing(detailsListing)}
                    >
                      <Trash2 className="size-4" />
                      Encerrar Anúncio
                    </Button>
                    <Button
                      onClick={() => {
                        const target = detailsListing;
                        setDetailsListing(null);
                        handleOpenEdit(target);
                      }}
                    >
                      <Pencil className="size-4" />
                      Editar Anúncio
                    </Button>
                  </>
                ) : (
                  <Button
                    className="w-full sm:w-auto"
                    onClick={() => {
                      const target = detailsListing;
                      setDetailsListing(null);
                      handleOpenNegotiate(target);
                    }}
                  >
                    <MessageSquare className="size-4" />
                    Negociar com @{detailsListing.seller.username}
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Confirmação Encerrar Anúncio */}
      <Dialog
        open={Boolean(confirmRemoveListing)}
        onOpenChange={(isOpen) => {
          if (!isOpen && !isRemoving) setConfirmRemoveListing(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Encerrar anúncio no bazar?</DialogTitle>
            <DialogDescription>
              O anúncio de{" "}
              <strong className="text-foreground">
                {confirmRemoveListing?.game.title}
              </strong>{" "}
              será removido da vitrine pública, mas o jogo continuará salvo na
              sua coleção.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRemoving}
              onClick={() => setConfirmRemoveListing(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isRemoving}
              onClick={handleConfirmRemove}
            >
              {isRemoving && <Loader2 className="size-4 animate-spin" />}
              Confirmar Encerramento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
