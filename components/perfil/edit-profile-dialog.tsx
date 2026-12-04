"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Clock,
  Loader2,
  Lock,
  Pencil,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { updateProfileAction } from "@/actions/perfil";
import { PlayerAvatar } from "@/components/layout/player-avatar";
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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AVATAR_PRESETS,
  getPresetAvatarDataUrl,
} from "@/lib/constants/avatars";
import {
  DAY_PERIODS_PT,
  HOBBY_TIME_OPTIONS,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  MECHANICS_OPTIONS,
  normalizeNeighborhood,
  STYLES_OPTIONS,
  WEEKDAYS_PT,
} from "@/lib/constants/manaus";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { optimizeImageToWebP } from "@/lib/utils/image-optimizer";
import type { Profile } from "@/types/database";

interface EditProfileDialogProps {
  profile: Profile;
  defaultAddress?: string | null;
  triggerLabel?: string;
  triggerVariant?: "outline" | "default";
}

const MAX_AVATAR_INPUT_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function EditProfileDialog({
  profile,
  defaultAddress = null,
  triggerLabel = "Editar Perfil",
  triggerVariant = "outline",
}: EditProfileDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [neighborhood, setNeighborhood] = useState(
    normalizeNeighborhood(profile.neighborhood)
  );
  const [bio, setBio] = useState(profile.bio ?? "");
  const [boardgameStory, setBoardgameStory] = useState(
    profile.boardgame_story ?? ""
  );
  const [hobbyTime, setHobbyTime] = useState(profile.hobby_time ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [avatarPreset, setAvatarPreset] = useState(profile.avatar_preset ?? "");
  const [avatarTab, setAvatarTab] = useState<"preset" | "upload">(
    profile.avatar_url ? "upload" : "preset"
  );
  const [privateAddress, setPrivateAddress] = useState(defaultAddress ?? "");
  const [favoriteMechanics, setFavoriteMechanics] = useState<string[]>(
    profile.favorite_mechanics ?? []
  );
  const [favoriteStyles, setFavoriteStyles] = useState<string[]>(
    profile.favorite_styles ?? []
  );
  const [availabilityDays, setAvailabilityDays] = useState<string[]>(
    profile.availability_days ?? []
  );
  const [availabilityPeriods, setAvailabilityPeriods] = useState<string[]>(
    profile.availability_periods ?? []
  );
  const [availabilityNotes, setAvailabilityNotes] = useState(
    profile.availability_notes ?? ""
  );

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isPending, startTransition] = useTransition();

  function resetFormFromProfile() {
    setFullName(profile.full_name ?? "");
    setNeighborhood(normalizeNeighborhood(profile.neighborhood));
    setBio(profile.bio ?? "");
    setBoardgameStory(profile.boardgame_story ?? "");
    setHobbyTime(profile.hobby_time ?? "");
    setAvatarUrl(profile.avatar_url ?? "");
    setAvatarPreset(profile.avatar_preset ?? "");
    setAvatarTab(profile.avatar_url ? "upload" : "preset");
    setPrivateAddress(defaultAddress ?? "");
    setFavoriteMechanics(profile.favorite_mechanics ?? []);
    setFavoriteStyles(profile.favorite_styles ?? []);
    setAvailabilityDays(profile.availability_days ?? []);
    setAvailabilityPeriods(profile.availability_periods ?? []);
    setAvailabilityNotes(profile.availability_notes ?? "");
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

  function handleSelectPreset(presetId: string) {
    setAvatarPreset(presetId);
    setAvatarUrl("");
  }

  async function handleAvatarFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const rawFile = event.target.files?.[0];
    if (!rawFile) return;

    if (!ALLOWED_MIME_TYPES.has(rawFile.type)) {
      toast.error("Envie uma imagem JPG, PNG, WebP ou GIF.");
      event.target.value = "";
      return;
    }

    if (rawFile.size > MAX_AVATAR_INPUT_BYTES) {
      toast.error("Escolha uma imagem de até 10 MB para otimização.");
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
      const optimizedFile = await optimizeImageToWebP(rawFile, {
        maxDimension: 256,
        quality: 0.82,
        squareCrop: true,
        fileNameBase: "avatar",
      });

      const ext = optimizedFile.type === "image/webp" ? "webp" : "jpg";
      const storagePath = `${profile.id}/avatar.${ext}`;
      const supabase = createClient();

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(storagePath, optimizedFile, {
          cacheControl: "3600",
          upsert: true,
          contentType: optimizedFile.type,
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

      const kb = Math.max(1, Math.round(optimizedFile.size / 1024));
      setAvatarUrl(`${publicUrl}?v=${Date.now()}`);
      setAvatarPreset("");
      toast.success(
        `Foto otimizada (${kb} KB)! Clique em "Salvar Alterações" para concluir.`
      );
    } catch {
      toast.error("Falha inesperada ao processar e enviar a foto de avatar.");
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
        boardgame_story: boardgameStory,
        hobby_time: hobbyTime || null,
        favorite_mechanics: favoriteMechanics,
        favorite_styles: favoriteStyles,
        availability_days: availabilityDays,
        availability_periods: availabilityPeriods,
        availability_notes: availabilityNotes,
        avatar_url: avatarUrl || null,
        avatar_preset: avatarPreset || null,
        default_address: privateAddress || null,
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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button variant={triggerVariant} size="sm" className="gap-1.5" />
        }
      >
        <Pencil className="size-3.5" />
        {triggerLabel}
      </DialogTrigger>

      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Editar Perfil do Jogador</DialogTitle>
          <DialogDescription>
            Personalize seu avatar regional, conte sua história nos tabuleiros e
            configure sua disponibilidade em Manaus.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Seletor Dual de Avatar (Pré-Prontos Regionais ou Upload WebP Otimizado) */}
          <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <PlayerAvatar
                  name={fullName || profile.username}
                  avatarUrl={avatarUrl || null}
                  avatarPreset={avatarPreset || null}
                  size="lg"
                  className="size-16 border-2 border-primary/40"
                />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Avatar do Jogador
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Escolha um avatar temático de Manaus ou envie sua foto
                    (otimizada para 256×256 WebP).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAvatarTab("preset")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    avatarTab === "preset"
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Sparkles className="size-3.5" />
                  Avatares Prontos
                </button>
                <button
                  type="button"
                  onClick={() => setAvatarTab("upload")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    avatarTab === "upload"
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Camera className="size-3.5" />
                  Enviar Foto
                </button>
              </div>
            </div>

            {avatarTab === "preset" ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatarPreset === preset.id && !avatarUrl;
                  const dataUrl = getPresetAvatarDataUrl(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={cn(
                        "relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all",
                        selected
                          ? "border-primary bg-primary/15 ring-2 ring-primary/30"
                          : "border-border bg-card hover:border-primary/40 hover:bg-muted/60"
                      )}
                    >
                      {selected && (
                        <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" />
                        </span>
                      )}
                      {dataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={dataUrl}
                          alt={preset.label}
                          className="size-11 rounded-full"
                        />
                      )}
                      <span className="line-clamp-1 text-[10px] font-semibold text-foreground">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-card/60 p-3">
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
                  {isUploadingAvatar
                    ? "Otimizando e enviando..."
                    : "Selecionar Foto (WebP automático)"}
                </Button>
                {(avatarUrl || avatarPreset) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-destructive hover:text-destructive"
                    onClick={() => {
                      setAvatarUrl("");
                      setAvatarPreset("");
                    }}
                    disabled={isUploadingAvatar || isPending}
                  >
                    <Trash2 className="size-3.5" />
                    Limpar Avatar
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Nome, Bairro e Tempo no Hobby */}
          <div className="grid gap-4 sm:grid-cols-3">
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
                <SelectContent className="max-h-72">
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
              <Label htmlFor="edit-profile-hobby-time">Tempo de hobby</Label>
              <Select
                value={hobbyTime || "__none__"}
                onValueChange={(value) => {
                  if (!value) return;
                  setHobbyTime(value === "__none__" ? "" : value);
                }}
                disabled={isPending}
              >
                <SelectTrigger id="edit-profile-hobby-time" className="w-full">
                  <SelectValue>
                    {(val: string | null) =>
                      !val || val === "__none__"
                        ? "Não informado"
                        : val
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Não informado</SelectItem>
                  {HOBBY_TIME_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Endereço Privado para Criação Rápida de Mesas */}
          <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
            <Label
              htmlFor="edit-profile-private-address"
              className="flex items-center gap-1.5 text-amber-200"
            >
              <Lock className="size-3.5 text-amber-400" />
              Endereço salvo para criação de mesas (Privado)
            </Label>
            <Input
              id="edit-profile-private-address"
              maxLength={300}
              placeholder="Ex.: Rua Acre, 120, Condomínio Rio Negro, Bloco B (opcional)"
              value={privateAddress}
              onChange={(e) => setPrivateAddress(e.target.value)}
              disabled={isPending}
            />
            <p className="text-[11px] text-amber-200/85">
              <strong>Privacidade garantida:</strong> este endereço{" "}
              <strong>nunca</strong> é exibido no seu perfil público. Ele serve
              exclusivamente como opção rápida de preenchimento quando você for
              criar uma mesa.
            </p>
          </div>

          {/* História com o Board Game & Bio */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-profile-story">
                  História com o Board Game
                </Label>
                <span className="text-xs text-muted-foreground">
                  {boardgameStory.length}/1500
                </span>
              </div>
              <Textarea
                id="edit-profile-story"
                rows={4}
                maxLength={1500}
                placeholder="Como você começou no hobby? Qual foi seu primeiro jogo moderno? Que experiências curte na mesa?"
                value={boardgameStory}
                onChange={(e) => setBoardgameStory(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="edit-profile-bio">Resumo / Bio curta</Label>
                <span className="text-xs text-muted-foreground">
                  {bio.length}/500
                </span>
              </div>
              <Textarea
                id="edit-profile-bio"
                rows={4}
                maxLength={500}
                placeholder="Ex.: Curto euros médios/pesados, ensino regras com paciência e gosto de mesas descontraídas."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>

          {/* Disponibilidade Geral de Dias e Horários */}
          <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="size-4 text-primary" />
              Disponibilidade Geral para Jogar
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Dias da semana preferidos
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS_PT.map((day) => {
                  const selected = availabilityDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        toggleSelection(
                          day,
                          availabilityDays,
                          setAvailabilityDays
                        )
                      }
                      disabled={isPending}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Turnos disponíveis
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_PERIODS_PT.map((period) => {
                    const selected = availabilityPeriods.includes(period);
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() =>
                          toggleSelection(
                            period,
                            availabilityPeriods,
                            setAvailabilityPeriods
                          )
                        }
                        disabled={isPending}
                        className={cn(
                          "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                          selected
                            ? "border-amber-500 bg-amber-500 text-stone-950"
                            : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {period}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="edit-profile-availability-notes"
                  className="text-xs text-muted-foreground"
                >
                  Detalhes de horário (opcional)
                </Label>
                <Input
                  id="edit-profile-availability-notes"
                  maxLength={250}
                  placeholder="Ex.: Sextas após 19h e sábados a partir das 14h"
                  value={availabilityNotes}
                  onChange={(e) => setAvailabilityNotes(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          </div>

          {/* Tipos / Estilos Favoritos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Tipos de Jogos Favoritos</Label>
              <span className="text-xs text-muted-foreground">
                {favoriteStyles.length} selecionado(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-background/60 p-3">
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
                        ? "border-amber-500 bg-amber-500 text-stone-950"
                        : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mecânicas Favoritas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Mecânicas Favoritas</Label>
              <span className="text-xs text-muted-foreground">
                {favoriteMechanics.length} selecionada(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-background/60 p-3">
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
