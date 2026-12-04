"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Pencil, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { ProfileEditForm } from "./profile-edit-form";

interface InlineProfileEditorProps {
  profile: Profile;
  defaultAddress?: string | null;
  defaultOpen?: boolean;
}

/**
 * Painel expansível inline no /meu-perfil para editar dados diretamente na página.
 * Abre automaticamente quando o perfil ainda está incompleto.
 */
export function InlineProfileEditor({
  profile,
  defaultAddress = null,
  defaultOpen = false,
}: InlineProfileEditorProps) {
  const [expanded, setExpanded] = useState(defaultOpen);

  return (
    <Card
      id="editar-meus-dados"
      className={cn(
        "border-border transition-colors",
        expanded && "border-primary/40 bg-card"
      )}
    >
      <CardHeader className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
            <UserCog className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold">
              Editar Meus Dados
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Nome, apelido (@username), avatar, bairro, endereço privado,
              história e disponibilidade.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={expanded ? "outline" : "default"}
          size="sm"
          className="gap-1.5 self-start sm:self-auto"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
        >
          <Pencil className="size-3.5" />
          {expanded ? "Recolher Edição" : "Editar Meus Dados"}
          {expanded ? (
            <ChevronUp className="size-3.5" />
          ) : (
            <ChevronDown className="size-3.5" />
          )}
        </Button>
      </CardHeader>

      {expanded && (
        <CardContent className="border-t border-border pt-5">
          <ProfileEditForm
            profile={profile}
            defaultAddress={defaultAddress}
            onCancel={() => setExpanded(false)}
            cancelLabel="Fechar"
            onSaved={() => setExpanded(false)}
          />
        </CardContent>
      )}
    </Card>
  );
}
