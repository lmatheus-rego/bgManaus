"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Profile } from "@/types/database";
import { ProfileEditForm } from "./profile-edit-form";

interface EditProfileDialogProps {
  profile: Profile;
  defaultAddress?: string | null;
  triggerLabel?: string;
  triggerVariant?: "outline" | "default";
}

export function EditProfileDialog({
  profile,
  defaultAddress = null,
  triggerLabel = "Editar Perfil",
  triggerVariant = "outline",
}: EditProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setFormKey((prev) => prev + 1);
    }
    setOpen(nextOpen);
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
            Atualize seu apelido, avatar, história com jogos & RPG e
            disponibilidade em Manaus.
          </DialogDescription>
        </DialogHeader>

        <ProfileEditForm
          key={formKey}
          profile={profile}
          defaultAddress={defaultAddress}
          onCancel={() => setOpen(false)}
          onSaved={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
