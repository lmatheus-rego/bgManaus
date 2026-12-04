"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AtSign,
  Check,
  Clock,
  Dice5,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import {
  adminCreateVenueAction,
  submitVenueRequestAction,
} from "@/actions/lugares";
import {
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  VENUE_SERVICES,
} from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { optimizeImageToWebP } from "@/lib/utils/image-optimizer";
import type { VenueService } from "@/types/database";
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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface VenueFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "request" | "admin";
  currentUserId: string;
}

const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024;

export function VenueFormDialog({
  open,
  onOpenChange,
  mode,
  currentUserId,
}: VenueFormDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [services, setServices] = useState<VenueService[]>(["jogatina"]);
  const [neighborhood, setNeighborhood] = useState<string>("Adrianópolis");
  const [address, setAddress] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [phoneWhatsapp, setPhoneWhatsapp] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  function toggleService(service: VenueService) {
    setServices((prev) =>
      prev.includes(service)
        ? prev.filter((item) => item !== service)
        : [...prev, service]
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido (PNG, JPG ou WebP).");
      return;
    }

    if (file.size > MAX_RAW_IMAGE_BYTES) {
      toast.error("A imagem deve ter no máximo 10 MB antes da otimização.");
      return;
    }

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function clearImage() {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview(null);
  }

  function resetForm() {
    setName("");
    setDescription("");
    setServices(["jogatina"]);
    setNeighborhood("Adrianópolis");
    setAddress("");
    setOpeningHours("");
    setPhoneWhatsapp("");
    setInstagramUrl("");
    setWebsiteUrl("");
    clearImage();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (services.length === 0) {
      toast.error("Selecione pelo menos um serviço oferecido pelo local.");
      return;
    }

    startTransition(async () => {
      let uploadedImageUrl: string | null = null;

      if (imageFile) {
        if (!isSupabaseConfigured()) {
          toast.error("Supabase Storage não está configurado neste ambiente.");
          return;
        }

        const optimized = await optimizeImageToWebP(imageFile, {
          maxDimension: 1200,
          quality: 0.82,
          fileNameBase: "local",
        });

        const ext = optimized.type === "image/jpeg" ? "jpg" : "webp";
        const filePath = `${currentUserId}/${Date.now()}-local.${ext}`;

        const supabase = createClient();
        const { error: uploadError } = await supabase.storage
          .from("venue-images")
          .upload(filePath, optimized, {
            cacheControl: "3600",
            contentType: optimized.type,
            upsert: false,
          });

        if (uploadError) {
          toast.error(`Erro ao enviar a foto: ${uploadError.message}`);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("venue-images")
          .getPublicUrl(filePath);
        uploadedImageUrl = publicUrlData.publicUrl;
      }

      const payload = {
        name,
        description,
        services,
        neighborhood,
        address,
        openingHours: openingHours.trim() || null,
        phoneWhatsapp: phoneWhatsapp.trim() || null,
        instagramUrl: instagramUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        imageUrl: uploadedImageUrl,
      };

      const result =
        mode === "admin"
          ? await adminCreateVenueAction(payload)
          : await submitVenueRequestAction(payload);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        mode === "admin"
          ? "Lugar publicado na vitrine de Manaus!"
          : "Solicitação enviada! A moderação irá revisar e publicar em breve."
      );
      resetForm();
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "admin" ? (
              <ShieldCheck className="size-5 text-amber-400" />
            ) : (
              <Store className="size-5 text-primary" />
            )}
            {mode === "admin"
              ? "Adicionar Lugar em Manaus (Admin)"
              : "Solicitar Inclusão de Lugar"}
          </DialogTitle>
          <DialogDescription>
            {mode === "admin"
              ? "Cadastre diretamente uma luderia, loja de jogos ou espaço de jogatina aprovado na vitrine oficial."
              : "Indique uma loja, luderia ou café em Manaus que venda, alugue ou tenha mesas para jogos de tabuleiro. Nossa equipe validará os dados antes de publicar."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="venue-name">Nome do estabelecimento *</Label>
            <Input
              id="venue-name"
              required
              minLength={2}
              maxLength={120}
              placeholder="Ex.: Taverna Amazônica Luderia"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label>Serviços oferecidos *</Label>
            <div className="grid gap-2 sm:grid-cols-3">
              {VENUE_SERVICES.map((item) => {
                const selected = services.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => toggleService(item.value)}
                    disabled={isPending}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-background/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span className="leading-tight">{item.label}</span>
                    <span
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-transparent"
                      )}
                    >
                      {selected && <Check className="size-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Bairro em Manaus *</Label>
              <Select
                value={neighborhood}
                onValueChange={(val) => {
                  if (val) setNeighborhood(val);
                }}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecione o bairro">
                    {neighborhood}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {MANAUS_ZONES_AND_NEIGHBORHOODS.map((group) => (
                    <SelectGroup key={group.zone}>
                      <SelectLabel>{group.zone}</SelectLabel>
                      {group.neighborhoods.map((bairro) => (
                        <SelectItem key={bairro} value={bairro}>
                          {bairro}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                  <SelectGroup>
                    <SelectLabel>Outros</SelectLabel>
                    <SelectItem value="Outros">Outros</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="venue-hours">
                Horário de funcionamento (opcional)
              </Label>
              <div className="relative">
                <Clock className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="venue-hours"
                  maxLength={120}
                  placeholder="Ex.: Ter–Dom, 14h às 23h"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  disabled={isPending}
                  className="pl-8"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue-address">Endereço completo *</Label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="venue-address"
                required
                minLength={5}
                maxLength={240}
                placeholder="Rua, número, galeria ou ponto de referência"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={isPending}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue-description">Sobre o local *</Label>
            <Textarea
              id="venue-description"
              required
              minLength={10}
              maxLength={2000}
              rows={3}
              placeholder="Conte sobre o acervo de jogos, consumo mínimo, taxa de mesa, aluguel ou venda de títulos..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="venue-whatsapp">WhatsApp (opcional)</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="venue-whatsapp"
                  maxLength={40}
                  placeholder="(92) 99999-0000"
                  value={phoneWhatsapp}
                  onChange={(e) => setPhoneWhatsapp(e.target.value)}
                  disabled={isPending}
                  className="pl-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="venue-instagram">Instagram (opcional)</Label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="venue-instagram"
                  maxLength={240}
                  placeholder="@luderia_manaus"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  disabled={isPending}
                  className="pl-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="venue-website">Site / Catálogo (opcional)</Label>
              <div className="relative">
                <Globe className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="venue-website"
                  type="url"
                  maxLength={240}
                  placeholder="https://..."
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  disabled={isPending}
                  className="pl-8 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue-image">Foto ou fachada do local (opcional)</Label>
            {imagePreview ? (
              <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview}
                  alt="Pré-visualização do local"
                  className="aspect-[16/9] w-full object-cover"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  onClick={clearImage}
                  disabled={isPending}
                  className="absolute top-2 right-2 shadow-sm"
                  aria-label="Remover imagem"
                >
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <label
                htmlFor="venue-image"
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-4 text-center transition-colors hover:bg-muted/60"
              >
                <ImagePlus className="size-6 text-primary" />
                <span className="text-xs font-medium text-foreground">
                  Clique para anexar foto do local
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Otimizada automaticamente para WebP (até 1200px)
                </span>
                <input
                  id="venue-image"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  disabled={isPending}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Dice5 className="size-4" />
              )}
              {mode === "admin" ? "Publicar Lugar" : "Enviar Solicitação"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
