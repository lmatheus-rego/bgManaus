"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  Clock,
  Dice5,
  ImagePlus,
  Loader2,
  Scale,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { upsertListingAction } from "@/actions/bazar";
import { GameSearchCombobox } from "@/components/games/game-search-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  GAME_CONDITIONS,
  LISTING_TYPE_OPTIONS,
} from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { optimizeImageToWebP } from "@/lib/utils/image-optimizer";
import type { Game } from "@/types/database";
import type { BazarListing } from "./types";

interface CreateListingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId: string | null;
  initialListing?: BazarListing | null;
  onSuccess?: () => void;
}

const MAX_PHOTOS = 4;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function sanitizeFilename(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-");
  return normalized || "foto.jpg";
}

function parsePriceInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  // Suporta formatos PT-BR (150,00 ou 1.250,00) e US (150.00)
  const hasComma = cleaned.includes(",");
  const normalized = hasComma
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const parsed = Number(normalized);
  if (Number.isNaN(parsed)) return NaN;
  return Math.round(parsed * 100) / 100;
}

export function CreateListingDialog({
  open,
  onOpenChange,
  currentUserId,
  initialListing = null,
  onSuccess,
}: CreateListingDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEditing = Boolean(initialListing);

  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [listingType, setListingType] = useState<"sale" | "trade" | "both">(
    "sale"
  );
  const [priceText, setPriceText] = useState("");
  const [condition, setCondition] = useState<string>(GAME_CONDITIONS[1]);
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;

    if (initialListing) {
      setSelectedGame(initialListing.game);
      setListingType(initialListing.listing_type);
      setPriceText(
        initialListing.price !== null && initialListing.price !== undefined
          ? Number(initialListing.price).toFixed(2).replace(".", ",")
          : ""
      );
      setCondition(
        GAME_CONDITIONS.includes(
          initialListing.condition as (typeof GAME_CONDITIONS)[number]
        )
          ? (initialListing.condition as string)
          : GAME_CONDITIONS[1]
      );
      setDescription(initialListing.description ?? "");
      setPhotos(initialListing.photos ?? []);
    } else {
      setSelectedGame(null);
      setListingType("sale");
      setPriceText("");
      setCondition(GAME_CONDITIONS[1]);
      setDescription("");
      setPhotos([]);
    }
  }, [open, initialListing]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    if (!currentUserId) {
      toast.error("Você precisa estar logado para enviar fotos.");
      return;
    }

    if (!isSupabaseConfigured()) {
      toast.error(
        "O armazenamento de imagens não está configurado neste ambiente."
      );
      return;
    }

    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      toast.error(`Você pode enviar no máximo ${MAX_PHOTOS} fotos por anúncio.`);
      return;
    }

    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      toast.info(
        `Apenas ${remainingSlots} foto(s) adicionada(s) para respeitar o limite de ${MAX_PHOTOS}.`
      );
    }

    setIsUploading(true);
    const supabase = createClient();
    const uploadedUrls: string[] = [];

    try {
      for (const file of selectedFiles) {
        if (!file.type.startsWith("image/")) {
          toast.error(`"${file.name}" não é uma imagem válida.`);
          continue;
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
          toast.error(
            `"${file.name}" ultrapassa o limite de 5 MB por imagem.`
          );
          continue;
        }

        const optimizedFile = await optimizeImageToWebP(file, {
          maxDimension: 1200,
          quality: 0.82,
        });
        const safeName = sanitizeFilename(optimizedFile.name);
        const filePath = `${currentUserId}/${Date.now()}-${safeName}`;

        const { data, error } = await supabase.storage
          .from("used-games")
          .upload(filePath, optimizedFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: optimizedFile.type,
          });

        if (error || !data) {
          toast.error(
            `Erro ao enviar "${file.name}": ${error?.message ?? "falha no upload."}`
          );
          continue;
        }

        const { data: publicData } = supabase.storage
          .from("used-games")
          .getPublicUrl(data.path);

        if (publicData?.publicUrl) {
          uploadedUrls.push(publicData.publicUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        setPhotos((prev) => [...prev, ...uploadedUrls].slice(0, MAX_PHOTOS));
        toast.success(
          uploadedUrls.length === 1
            ? "Foto enviada com sucesso!"
            : `${uploadedUrls.length} fotos enviadas com sucesso!`
        );
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleRemovePhoto(urlToRemove: string) {
    setPhotos((prev) => prev.filter((url) => url !== urlToRemove));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedGame) {
      toast.error("Selecione o jogo que deseja anunciar.");
      return;
    }

    let parsedPrice: number | null = null;
    if (listingType === "sale" || listingType === "both") {
      parsedPrice = parsePriceInput(priceText);
      if (parsedPrice === null || Number.isNaN(parsedPrice) || parsedPrice <= 0) {
        toast.error("Informe um preço válido em R$ maior que zero.");
        return;
      }
    }

    startTransition(async () => {
      const result = await upsertListingAction({
        gameId: selectedGame.id,
        listingType,
        price: parsedPrice,
        condition,
        description: description.trim() || null,
        photos,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        isEditing
          ? `Anúncio de "${selectedGame.title}" atualizado!`
          : `"${selectedGame.title}" publicado no Bazar!`
      );
      onOpenChange(false);
      onSuccess?.();
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="size-4 text-primary" />
            {isEditing ? "Editar anúncio no bazar" : "Anunciar jogo no bazar"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Atualize o valor, estado de conservação, descrição ou fotos do seu exemplar."
              : "Anuncie seu Board Game ou RPG usado para venda ou troca em Manaus."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Seleção do Jogo */}
          <div className="space-y-2">
            <Label>Jogo *</Label>
            {selectedGame ? (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-2.5">
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/60 p-0.5">
                  {selectedGame.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedGame.cover_url}
                      alt={selectedGame.title}
                      className="size-full object-contain"
                    />
                  ) : (
                    <Dice5 className="size-6 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {selectedGame.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                    {(selectedGame.min_players || selectedGame.max_players) && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3" />
                        {selectedGame.min_players ?? "?"}–
                        {selectedGame.max_players ?? "?"} jog.
                      </span>
                    )}
                    {selectedGame.playtime_minutes && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {selectedGame.playtime_minutes} min
                      </span>
                    )}
                    {selectedGame.weight && (
                      <span className="inline-flex items-center gap-1">
                        <Scale className="size-3" />
                        Peso {Number(selectedGame.weight).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
                {!isEditing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedGame(null)}
                    disabled={isPending}
                  >
                    Trocar
                  </Button>
                )}
              </div>
            ) : (
              <GameSearchCombobox
                onSelect={(game) => setSelectedGame(game)}
                placeholder="Buscar jogo pelo nome em português..."
                disabled={isPending}
              />
            )}
          </div>

          {/* Tipo de anúncio */}
          <div className="space-y-2">
            <Label>Tipo de negociação *</Label>
            <div className="grid grid-cols-3 gap-2">
              {LISTING_TYPE_OPTIONS.map((opt) => {
                const active = listingType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isPending}
                    onClick={() => setListingType(opt.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:text-sm",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preço e Conservação */}
          <div className="grid gap-3 sm:grid-cols-2">
            {listingType !== "trade" ? (
              <div className="space-y-1.5">
                <Label htmlFor="listing-price">Preço (R$) *</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    R$
                  </span>
                  <Input
                    id="listing-price"
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="180,00"
                    value={priceText}
                    onChange={(e) => setPriceText(e.target.value)}
                    disabled={isPending}
                    className="pl-9"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center rounded-lg border border-dashed border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                Anúncio exclusivo para troca entre jogadores (sem valor em R$).
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Estado de conservação *</Label>
              <Select
                value={condition}
                onValueChange={(value) => {
                  if (value) setCondition(value);
                }}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecione o estado">
                    {(val: string | null) => val || "Selecione o estado"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {GAME_CONDITIONS.map((cond) => (
                    <SelectItem key={cond} value={cond}>
                      {cond}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <Label htmlFor="listing-description">
              Observações e detalhes do exemplar
            </Label>
            <Textarea
              id="listing-description"
              rows={3}
              maxLength={1000}
              placeholder="Ex.: Versão nacional em português, cartas com sleeves desde a abertura, caixa impecável. Entrego em mãos no Parque 10 ou Vieiralves."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
            <p className="text-right text-[11px] text-muted-foreground">
              {description.length}/1000 caracteres
            </p>
          </div>

          {/* Upload de Fotos Reais */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-1.5">
                <Camera className="size-3.5 text-muted-foreground" />
                Fotos reais do jogo (até {MAX_PHOTOS})
              </Label>
              <span className="text-xs text-muted-foreground">
                {photos.length}/{MAX_PHOTOS} adicionadas
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              disabled={isUploading || isPending || photos.length >= MAX_PHOTOS}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {photos.map((url, idx) => (
                <div
                  key={url}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted/60 p-1"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Foto ${idx + 1} do anúncio`}
                    className="size-full object-contain"
                  />
                  {idx === 0 && (
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                      Principal
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(url)}
                    disabled={isPending}
                    aria-label="Remover foto"
                    className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-destructive"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}

              {photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading || isPending}
                  className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-muted/30 p-2 text-center text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:bg-muted/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="size-5 animate-spin text-primary" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="size-5 text-primary" />
                      <span>Adicionar foto</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {photos.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setPhotos([])}
                disabled={isPending || isUploading}
              >
                <Trash2 className="size-3" />
                Limpar todas as fotos
              </Button>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending || isUploading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isPending || isUploading || !selectedGame}
            >
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEditing ? "Salvar Alterações" : "Publicar Anúncio"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
