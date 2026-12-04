"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarPlus,
  ImagePlus,
  Loader2,
  X,
} from "lucide-react";
import { createEventAction } from "@/actions/competicoes";
import { MANAUS_NEIGHBORHOODS } from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { optimizeImageToWebP } from "@/lib/utils/image-optimizer";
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

interface CreateEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId: string;
}

const MAX_BANNER_BYTES = 5 * 1024 * 1024;

function sanitizeFileName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-");
}

export function CreateEventDialog({
  open,
  onOpenChange,
  currentUserId,
}: CreateEventDialogProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [venueName, setVenueName] = useState("");
  const [neighborhood, setNeighborhood] = useState<string>(
    MANAUS_NEIGHBORHOODS[0]
  );
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [externalLink, setExternalLink] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      if (bannerPreview) {
        URL.revokeObjectURL(bannerPreview);
      }
    };
  }, [bannerPreview]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido (PNG, JPG ou WebP).");
      return;
    }

    if (file.size > MAX_BANNER_BYTES) {
      toast.error("O banner deve ter no máximo 5 MB.");
      return;
    }

    if (bannerPreview) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  }

  function clearBanner() {
    if (bannerPreview) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerFile(null);
    setBannerPreview(null);
  }

  function resetForm() {
    setTitle("");
    setEventDate("");
    setVenueName("");
    setNeighborhood(MANAUS_NEIGHBORHOODS[0]);
    setAddress("");
    setDescription("");
    setExternalLink("");
    clearBanner();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      let uploadedBannerUrl: string | null = null;

      if (bannerFile) {
        if (!isSupabaseConfigured()) {
          toast.error("Supabase Storage não está configurado neste ambiente.");
          return;
        }

        const supabase = createClient();
        const optimizedBanner = await optimizeImageToWebP(bannerFile, {
          maxDimension: 1200,
          quality: 0.82,
        });
        const safeName = sanitizeFileName(optimizedBanner.name);
        const filePath = `${currentUserId}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("event-banners")
          .upload(filePath, optimizedBanner, {
            cacheControl: "3600",
            upsert: false,
            contentType: optimizedBanner.type,
          });

        if (uploadError) {
          toast.error(
            `Erro ao enviar o banner: ${uploadError.message}`
          );
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("event-banners")
          .getPublicUrl(filePath);
        uploadedBannerUrl = publicUrlData.publicUrl;
      }

      const result = await createEventAction({
        title,
        description,
        eventDate,
        venueName,
        neighborhood,
        address,
        bannerUrl: uploadedBannerUrl,
        externalLink: externalLink.trim() || null,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Evento publicado no mural da comunidade!");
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
            <CalendarPlus className="size-5 text-primary" />
            Publicar Evento em Manaus
          </DialogTitle>
          <DialogDescription>
            Divulgue encontrões abertos, campeonatos, dias de demonstração ou
            noites de jogatina na comunidade manauara.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="event-title">Título do evento *</Label>
            <Input
              id="event-title"
              required
              minLength={3}
              maxLength={140}
              placeholder="Ex.: Encontrão BG Manaus — Sábado de Jogos"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="event-date">Data e horário *</Label>
              <Input
                id="event-date"
                type="datetime-local"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Bairro *</Label>
              <Select
                value={neighborhood}
                onValueChange={(val) => {
                  if (val) setNeighborhood(val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecione o bairro">
                    {neighborhood}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {MANAUS_NEIGHBORHOODS.map((bairro) => (
                    <SelectItem key={bairro} value={bairro}>
                      {bairro}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="event-venue">Nome do local *</Label>
              <Input
                id="event-venue"
                required
                minLength={2}
                maxLength={140}
                placeholder="Ex.: LudoManaus Café / Manauara Shopping"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-address">Endereço completo *</Label>
              <Input
                id="event-address"
                required
                minLength={5}
                maxLength={240}
                placeholder="Rua, número e ponto de referência"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-desc">Descrição *</Label>
            <Textarea
              id="event-desc"
              required
              minLength={10}
              maxLength={3000}
              rows={4}
              placeholder="Detalhes sobre jogos disponíveis, taxa de entrada (se houver), premiação ou regras do encontro..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="event-link">
              Link externo (inscrição, Instagram ou WhatsApp — opcional)
            </Label>
            <Input
              id="event-link"
              type="url"
              placeholder="https://..."
              value={externalLink}
              onChange={(e) => setExternalLink(e.target.value)}
              disabled={isPending}
            />
          </div>

          {/* Upload opcional de Banner */}
          <div className="space-y-1.5">
            <Label htmlFor="event-banner">Banner do evento (opcional)</Label>
            {bannerPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bannerPreview}
                  alt="Pré-visualização do banner"
                  className="aspect-[16/9] w-full object-cover"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  onClick={clearBanner}
                  disabled={isPending}
                  className="absolute top-2 right-2 shadow-sm"
                  aria-label="Remover banner"
                >
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <label
                htmlFor="event-banner"
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5 text-center transition-colors hover:bg-muted/60"
              >
                <ImagePlus className="size-6 text-primary" />
                <span className="text-xs font-medium text-foreground">
                  Clique para enviar uma imagem de capa (até 5 MB)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  PNG, JPG ou WebP • Proporção recomendada 16:9
                </span>
                <input
                  id="event-banner"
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
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Publicar Evento
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
