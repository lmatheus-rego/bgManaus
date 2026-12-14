"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarPlus,
  FileText,
  ImagePlus,
  Images,
  Loader2,
  Paperclip,
  Pencil,
  X,
} from "lucide-react";
import { createEventAction, updateEventAction } from "@/actions/competicoes";
import { MANAUS_NEIGHBORHOODS } from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { optimizeImageToWebP } from "@/lib/utils/image-optimizer";
import type { CommunityEvent, EventAttachment } from "@/types/database";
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
  isLabgAdmin?: boolean;
  eventToEdit?: CommunityEvent | null;
}

const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function sanitizeFileName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-");
}

function toManausDateTimeLocal(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Manaus",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
  } catch {
    return "";
  }
}

export function CreateEventDialog({
  open,
  onOpenChange,
  currentUserId,
  isLabgAdmin = false,
  eventToEdit = null,
}: CreateEventDialogProps) {
  const router = useRouter();
  const isEditing = Boolean(eventToEdit);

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
  const [existingBannerUrl, setExistingBannerUrl] = useState<string | null>(
    null
  );

  // Galeria & Anexos (Administrador LABG ou organizador do evento)
  const [existingGalleryUrls, setExistingGalleryUrls] = useState<string[]>([]);
  const [newGalleryFiles, setNewGalleryFiles] = useState<
    Array<{ file: File; previewUrl: string }>
  >([]);
  const [existingAttachments, setExistingAttachments] = useState<
    EventAttachment[]
  >([]);
  const [newAttachmentFiles, setNewAttachmentFiles] = useState<File[]>([]);

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;

    if (eventToEdit) {
      setTitle(eventToEdit.title);
      setEventDate(toManausDateTimeLocal(eventToEdit.event_date));
      setVenueName(eventToEdit.venue_name);
      setNeighborhood(eventToEdit.neighborhood || MANAUS_NEIGHBORHOODS[0]);
      setAddress(eventToEdit.address);
      setDescription(eventToEdit.description);
      setExternalLink(eventToEdit.external_link ?? "");
      setBannerFile(null);
      setBannerPreview(eventToEdit.banner_url ?? null);
      setExistingBannerUrl(eventToEdit.banner_url ?? null);
      setExistingGalleryUrls(eventToEdit.gallery_urls ?? []);
      setNewGalleryFiles([]);
      setExistingAttachments(eventToEdit.attachments ?? []);
      setNewAttachmentFiles([]);
    } else {
      setTitle("");
      setEventDate("");
      setVenueName("");
      setNeighborhood(MANAUS_NEIGHBORHOODS[0]);
      setAddress("");
      setDescription("");
      setExternalLink("");
      setBannerFile(null);
      setBannerPreview(null);
      setExistingBannerUrl(null);
      setExistingGalleryUrls([]);
      setNewGalleryFiles([]);
      setExistingAttachments([]);
      setNewAttachmentFiles([]);
    }
  }, [open, eventToEdit]);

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

    if (bannerPreview && bannerPreview.startsWith("blob:")) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
    setExistingBannerUrl(null);
  }

  function clearBanner() {
    if (bannerPreview && bannerPreview.startsWith("blob:")) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerFile(null);
    setBannerPreview(null);
    setExistingBannerUrl(null);
  }

  function handleGalleryFilesChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const valid: Array<{ file: File; previewUrl: string }> = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        toast.error(`"${file.name}" não é uma imagem válida.`);
        continue;
      }
      if (file.size > MAX_BANNER_BYTES) {
        toast.error(`"${file.name}" excede 5 MB.`);
        continue;
      }
      valid.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    setNewGalleryFiles((prev) =>
      [...prev, ...valid].slice(0, Math.max(0, 20 - existingGalleryUrls.length))
    );
    e.target.value = "";
  }

  function handleAttachmentsChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const valid: File[] = [];
    for (const file of files) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        toast.error(`"${file.name}" excede o limite de 10 MB.`);
        continue;
      }
      valid.push(file);
    }

    setNewAttachmentFiles((prev) =>
      [...prev, ...valid].slice(0, Math.max(0, 15 - existingAttachments.length))
    );
    e.target.value = "";
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      const needsUpload =
        Boolean(bannerFile) ||
        newGalleryFiles.length > 0 ||
        newAttachmentFiles.length > 0;

      if (needsUpload && !isSupabaseConfigured()) {
        toast.error("Supabase Storage não está configurado neste ambiente.");
        return;
      }

      const supabase = needsUpload ? createClient() : null;
      let uploadedBannerUrl: string | null = existingBannerUrl;

      if (bannerFile && supabase) {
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
          toast.error(`Erro ao enviar o banner: ${uploadError.message}`);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("event-banners")
          .getPublicUrl(filePath);
        uploadedBannerUrl = publicUrlData.publicUrl;
      }

      const uploadedGalleryUrls: string[] = [...existingGalleryUrls];
      if (newGalleryFiles.length > 0 && supabase) {
        for (let idx = 0; idx < newGalleryFiles.length; idx++) {
          const item = newGalleryFiles[idx];
          const optimizedPhoto = await optimizeImageToWebP(item.file, {
            maxDimension: 1200,
            quality: 0.82,
          });
          const safeName = sanitizeFileName(optimizedPhoto.name);
          const filePath = `${currentUserId}/gallery-${Date.now()}-${idx}-${safeName}`;

          const { error: photoErr } = await supabase.storage
            .from("event-banners")
            .upload(filePath, optimizedPhoto, {
              cacheControl: "3600",
              upsert: false,
              contentType: optimizedPhoto.type,
            });

          if (photoErr) {
            toast.error(`Erro ao enviar foto "${item.file.name}": ${photoErr.message}`);
            return;
          }

          const { data: photoUrl } = supabase.storage
            .from("event-banners")
            .getPublicUrl(filePath);
          uploadedGalleryUrls.push(photoUrl.publicUrl);
        }
      }

      const uploadedAttachments: EventAttachment[] = [...existingAttachments];
      if (newAttachmentFiles.length > 0 && supabase) {
        for (let idx = 0; idx < newAttachmentFiles.length; idx++) {
          const file = newAttachmentFiles[idx];
          const safeName = sanitizeFileName(file.name);
          const filePath = `${currentUserId}/anexo-${Date.now()}-${idx}-${safeName}`;

          const { error: attErr } = await supabase.storage
            .from("event-banners")
            .upload(filePath, file, {
              cacheControl: "3600",
              upsert: false,
              contentType: file.type || "application/octet-stream",
            });

          if (attErr) {
            toast.error(`Erro ao enviar anexo "${file.name}": ${attErr.message}`);
            return;
          }

          const { data: attUrl } = supabase.storage
            .from("event-banners")
            .getPublicUrl(filePath);
          uploadedAttachments.push({
            name: file.name,
            url: attUrl.publicUrl,
            type: file.type || undefined,
            size: file.size,
          });
        }
      }

      const payload = {
        title,
        description,
        eventDate,
        venueName,
        neighborhood,
        address,
        bannerUrl: uploadedBannerUrl,
        externalLink: externalLink.trim() || null,
        galleryUrls: uploadedGalleryUrls,
        attachments: uploadedAttachments,
      };

      const result = eventToEdit
        ? await updateEventAction({ ...payload, eventId: eventToEdit.id })
        : await createEventAction(payload);

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        isEditing
          ? "Evento atualizado com sucesso!"
          : "Evento publicado no mural da comunidade!"
      );
      onOpenChange(false);
      router.refresh();
    });
  }

  const canAttachMedia = isLabgAdmin || isEditing;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEditing ? (
              <Pencil className="size-5 text-primary" />
            ) : (
              <CalendarPlus className="size-5 text-primary" />
            )}
            {isEditing
              ? "Editar Evento & Mídia"
              : "Publicar Evento em Manaus"}
          </DialogTitle>
          <DialogDescription>
            Divulgue encontrões de Board Games, sessões de RPG ou torneios em
            Manaus.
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
              placeholder="Ex.: Encontrão Mesa Aberta Manaus — Board Games & RPG"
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

          {/* Banner principal */}
          <div className="space-y-1.5">
            <Label htmlFor="event-banner">Banner do evento (opcional)</Label>
            {bannerPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-border bg-muted/60 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bannerPreview}
                  alt="Pré-visualização do banner"
                  className="aspect-[16/9] w-full object-contain"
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

          {/* Galeria de Fotos & Anexos (Administrador LABG / Organizador) */}
          {canAttachMedia && (
            <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5 text-xs font-semibold">
                    <Images className="size-3.5 text-primary" />
                    Galeria de fotos do evento
                  </Label>
                  <label
                    htmlFor="event-gallery-input"
                    className="cursor-pointer rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-muted"
                  >
                    + Adicionar fotos
                    <input
                      id="event-gallery-input"
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleGalleryFilesChange}
                      disabled={isPending}
                      className="sr-only"
                    />
                  </label>
                </div>

                {(existingGalleryUrls.length > 0 ||
                  newGalleryFiles.length > 0) && (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {existingGalleryUrls.map((url, idx) => (
                      <div
                        key={`existing-gal-${idx}`}
                        className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted/60 p-1"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Foto ${idx + 1}`}
                          className="size-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setExistingGalleryUrls((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label="Remover foto"
                          className="absolute top-1 right-1 rounded-full bg-background/90 p-0.5 text-destructive shadow-xs"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                    {newGalleryFiles.map((item, idx) => (
                      <div
                        key={`new-gal-${idx}`}
                        className="relative aspect-square overflow-hidden rounded-lg border border-primary/40 bg-muted/60 p-1"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.previewUrl}
                          alt={`Nova foto ${idx + 1}`}
                          className="size-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewGalleryFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label="Remover nova foto"
                          className="absolute top-1 right-1 rounded-full bg-background/90 p-0.5 text-destructive shadow-xs"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 border-t border-border/70 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5 text-xs font-semibold">
                    <Paperclip className="size-3.5 text-primary" />
                    Anexos (regulamento, chaves, PDFs até 10 MB)
                  </Label>
                  <label
                    htmlFor="event-attachments-input"
                    className="cursor-pointer rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-muted"
                  >
                    + Anexar arquivo
                    <input
                      id="event-attachments-input"
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
                      onChange={handleAttachmentsChange}
                      disabled={isPending}
                      className="sr-only"
                    />
                  </label>
                </div>

                {(existingAttachments.length > 0 ||
                  newAttachmentFiles.length > 0) && (
                  <ul className="space-y-1.5">
                    {existingAttachments.map((att, idx) => (
                      <li
                        key={`existing-att-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <FileText className="size-3.5 shrink-0 text-primary" />
                          <span className="truncate font-medium">
                            {att.name}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExistingAttachments((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remover anexo ${att.name}`}
                          className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    ))}
                    {newAttachmentFiles.map((file, idx) => (
                      <li
                        key={`new-att-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-primary/40 bg-card px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <FileText className="size-3.5 shrink-0 text-primary" />
                          <span className="truncate font-medium">
                            {file.name}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setNewAttachmentFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remover novo anexo ${file.name}`}
                          className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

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
              {isEditing ? "Salvar Alterações" : "Publicar Evento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
