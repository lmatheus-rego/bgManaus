"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { updateProfileAction } from "@/actions/perfil";
import {
  MANAUS_NEIGHBORHOODS,
  MECHANICS_OPTIONS,
  STYLES_OPTIONS,
} from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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

interface EditProfileDialogProps {
  profile: Profile;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function sanitizeFilename(name: string): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || "avatar.png";
}

export function EditProfileDialog({ profile }: EditProfileDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [neighborhood, setNeighborhood] = useState(
    profile.neighborhood || "Outros"
  );
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [favoriteMechanics, setFavoriteMechanics] = useState<string[]>(
    profile.favorite_mechanics ?? []
  );
  const [favoriteStyles, setFavoriteStyles] = useState<string[]>(
    profile.favorite_styles ?? []
  );
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isPending, startTransition] = useTransition();

  function resetFormFromProfile() {
    setFullName(profile.full_name ?? "");
    setNeighborhood(profile.neighborhood || "Outros");
    setBio(profile.bio ?? "");
    setAvatarUrl(profile.avatar_url ?? "");
    setFavoriteMechanics(profile.favorite_mechanics ?? []);
    setFavoriteStyles(profile.favorite_styles ?? []);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      resetFormFromProfile();
    }
    setOpen(nextOpen);
  }

  function toggleSelection(
    item: string,
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setter(
      current.includes(item)
        ? current.filter((existing) => existing !== item)
        : [...current, item]
    );
  }

  async function handleAvatarFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error("Envie uma imagem JPG, PNG, WebP ou GIF.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("A imagem de avatar deve ter no máximo 5 MB.");
      event.target.value = "";
      return;
    }

    if (!isSupabaseConfigured()) {
      toast.error("Storage do Supabase não configurado neste ambiente.");
      event.target.value = "";
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const supabase = createClient();
      const safeName = sanitizeFilename(file.name);
      const storagePath = `${profile.id}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: true,
        });

      if (uploadError) {
        toast.error(
          uploadError.message || "Não foi possível enviar a foto de perfil."
        );
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(storagePath);

      setAvatarUrl(publicUrl);
      toast.success("Foto enviada! Clique em salvar para concluir.");
    } catch {
      toast.error("Falha inesperada ao enviar a foto de avatar.");
    } finally {
      setIsUploadingAvatar(false);
      event.target.value = "";
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await updateProfileAction({
        full_name: fullName,
        neighborhood,
        bio,
        favorite_mechanics: favoriteMechanics,
        favorite_styles: favoriteStyles,
        avatar_url: avatarUrl || null,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Perfil atualizado com sucesso!");
      setOpen(false);
      router.refresh();
    });
  }

  const initials = (fullName || profile.username || "BG")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" className="gap-1.5" />}
      >
        <Pencil className="size-3.5" />
        Editar Perfil
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Editar Perfil do Jogador</DialogTitle>
          <DialogDescription>
            Atualize seu avatar, bairro em Manaus e preferências de jogos para
            encontrar mesas combinando com o seu estilo.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Upload de Avatar */}
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/30 p-3.5 sm:flex-row sm:items-center">
            <Avatar className="size-20 shrink-0">
              <AvatarImage
                src={avatarUrl || undefined}
                alt={fullName || profile.username}
              />
              <AvatarFallback className="bg-primary/15 text-lg font-bold text-primary">
                {initials || "BG"}
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-1 flex-col gap-2">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Foto de Perfil
                </p>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, WebP ou GIF até 5 MB.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={handleAvatarFileChange}
                  disabled={isUploadingAvatar || isPending}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar || isPending}
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Camera className="size-3.5" />
                  )}
                  {isUploadingAvatar ? "Enviando..." : "Alterar Foto"}
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-destructive hover:text-destructive"
                    onClick={() => setAvatarUrl("")}
                    disabled={isUploadingAvatar || isPending}
                  >
                    <Trash2 className="size-3.5" />
                    Remover
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Nome e Bairro */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-profile-fullname">Nome completo</Label>
              <Input
                id="edit-profile-fullname"
                placeholder="Ex.: Mariana Souza"
                value={fullName}
                maxLength={100}
                onChange={(e) => setFullName(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-profile-neighborhood">
                Bairro em Manaus
              </Label>
              <Select
                value={neighborhood}
                onValueChange={(value) => {
                  if (value) setNeighborhood(value);
                }}
                disabled={isPending}
              >
                <SelectTrigger
                  id="edit-profile-neighborhood"
                  className="w-full"
                >
                  <SelectValue placeholder="Selecione seu bairro" />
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

          {/* Bio */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="edit-profile-bio">Sobre você</Label>
              <span className="text-xs text-muted-foreground">
                {bio.length}/500
              </span>
            </div>
            <Textarea
              id="edit-profile-bio"
              rows={3}
              maxLength={500}
              placeholder="Conte quais jogos mais curte, disponibilidade nos fins de semana em Manaus..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              disabled={isPending}
            />
          </div>

          {/* Mecânicas Favoritas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Mecânicas Favoritas</Label>
              <span className="text-xs text-muted-foreground">
                {favoriteMechanics.length} selecionada(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-background p-3">
              {MECHANICS_OPTIONS.map((mech) => {
                const selected = favoriteMechanics.includes(mech);
                return (
                  <button
                    key={mech}
                    type="button"
                    onClick={() =>
                      toggleSelection(
                        mech,
                        favoriteMechanics,
                        setFavoriteMechanics
                      )
                    }
                    disabled={isPending}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {mech}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Estilos Favoritos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Estilos Favoritos</Label>
              <span className="text-xs text-muted-foreground">
                {favoriteStyles.length} selecionado(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-background p-3">
              {STYLES_OPTIONS.map((style) => {
                const selected = favoriteStyles.includes(style);
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() =>
                      toggleSelection(style, favoriteStyles, setFavoriteStyles)
                    }
                    disabled={isPending}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      selected
                        ? "border-amber-600 bg-amber-600 text-white"
                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending || isUploadingAvatar}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || isUploadingAvatar}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
