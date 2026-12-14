"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  AtSign,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  adminDeleteVenueAction,
  adminReviewVenueAction,
} from "@/actions/lugares";
import { cn } from "@/lib/utils";
import type { Profile, Venue, VenueStatus } from "@/types/database";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VenueFormDialog } from "./venue-form-dialog";
import {
  buildWhatsappHref,
  isVenueService,
  VENUE_SERVICE_BADGES,
} from "./venue-helpers";

export type VenueSubmitterSummary = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url" | "avatar_preset"
>;

export interface AdminVenueItem extends Venue {
  submitter: VenueSubmitterSummary | null;
}

interface AdminVenuesClientProps {
  venues: AdminVenueItem[];
  currentUserId: string;
}

const STATUS_META: Record<
  VenueStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Pendente",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  approved: {
    label: "Aprovado",
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  rejected: {
    label: "Rejeitado",
    badgeClass: "border-destructive/40 bg-destructive/15 text-destructive",
  },
};

function formatDateManaus(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Manaus",
  }).format(new Date(iso));
}

export function AdminVenuesClient({
  venues,
  currentUserId,
}: AdminVenuesClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<VenueStatus>("pending");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const pendingVenues = useMemo(
    () => venues.filter((v) => v.status === "pending"),
    [venues]
  );
  const approvedVenues = useMemo(
    () => venues.filter((v) => v.status === "approved"),
    [venues]
  );
  const rejectedVenues = useMemo(
    () => venues.filter((v) => v.status === "rejected"),
    [venues]
  );

  async function handleReview(
    venueId: string,
    status: Extract<VenueStatus, "approved" | "rejected">
  ) {
    setReviewingId(venueId);
    try {
      const result = await adminReviewVenueAction({ venueId, status });
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        status === "approved"
          ? "Lugar aprovado e publicado na vitrine!"
          : "Solicitação marcada como rejeitada."
      );
      router.refresh();
    } finally {
      setReviewingId(null);
    }
  }

  async function handleDelete(venueId: string) {
    setDeletingId(venueId);
    try {
      const result = await adminDeleteVenueAction(venueId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success("Registro de lugar excluído.");
      setConfirmDeleteId(null);
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  function renderVenueCard(venue: AdminVenueItem) {
    const statusMeta = STATUS_META[venue.status];
    const whatsappHref = buildWhatsappHref(venue.phone_whatsapp);
    const isBusy = reviewingId === venue.id || deletingId === venue.id;
    const isConfirmingDelete = confirmDeleteId === venue.id;
    const submitterName = venue.submitter?.username
      ? `@${venue.submitter.username}`
      : null;

    return (
      <Card key={venue.id} className="overflow-hidden">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row">
            {/* Miniatura / Foto */}
            <div className="shrink-0 md:w-52">
              {venue.image_url ? (
                <div className="aspect-[16/10] overflow-hidden rounded-lg border border-border bg-muted/60 p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={venue.image_url}
                    alt={venue.name}
                    className="size-full object-contain"
                  />
                </div>
              ) : (
                <div className="bg-encontro-aguas flex aspect-[16/10] items-center justify-center rounded-lg border border-border">
                  <Store className="size-8 text-sky-700/80 dark:text-sky-300/80" />
                </div>
              )}
            </div>

            {/* Conteúdo */}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className={statusMeta.badgeClass}>
                      {statusMeta.label}
                    </Badge>
                    {venue.services.map((svc) => {
                      if (!isVenueService(svc)) return null;
                      const meta = VENUE_SERVICE_BADGES[svc];
                      return (
                        <Badge
                          key={svc}
                          variant="outline"
                          className={cn("text-[11px]", meta.className)}
                        >
                          {meta.shortLabel}
                        </Badge>
                      );
                    })}
                  </div>
                  <h3 className="text-base font-bold text-foreground sm:text-lg">
                    {venue.name}
                  </h3>
                </div>

                <span className="text-xs text-muted-foreground">
                  {formatDateManaus(venue.created_at)}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {venue.description}
              </p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-primary" />
                  {venue.address} — <strong>{venue.neighborhood}</strong>
                </span>
                {venue.opening_hours && (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="size-3.5 text-amber-400" />
                    {venue.opening_hours}
                  </span>
                )}
              </div>

              {/* Contatos e Autor */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {venue.submitter && submitterName && (
                    <Link
                      href={`/perfil/${venue.submitter.username}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 py-0.5 pr-2.5 pl-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <PlayerAvatar
                        name={submitterName}
                        avatarUrl={venue.submitter.avatar_url}
                        avatarPreset={venue.submitter.avatar_preset}
                        size="sm"
                        className="size-5"
                      />
                      <span>@{venue.submitter.username}</span>
                    </Link>
                  )}

                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" }),
                        "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      <MessageCircle className="size-3" />
                      {venue.phone_whatsapp}
                    </a>
                  )}
                  {venue.instagram_url && (
                    <a
                      href={venue.instagram_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" }),
                        "border-pink-500/35 bg-pink-500/10 text-pink-300"
                      )}
                    >
                      <AtSign className="size-3" />
                      Instagram
                    </a>
                  )}
                  {venue.website_url && (
                    <a
                      href={venue.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" }),
                        "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                      )}
                    >
                      <Globe className="size-3" />
                      Site
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>

                {/* Ações de Moderação */}
                <div className="flex flex-wrap items-center gap-2">
                  {venue.status !== "approved" && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleReview(venue.id, "approved")}
                    >
                      {reviewingId === venue.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="size-3.5" />
                      )}
                      Aprovar e Publicar
                    </Button>
                  )}

                  {venue.status !== "rejected" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => handleReview(venue.id, "rejected")}
                      className="border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15"
                    >
                      {reviewingId === venue.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <XCircle className="size-3.5" />
                      )}
                      Rejeitar
                    </Button>
                  )}

                  {!isConfirmingDelete ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(venue.id)}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      Excluir
                    </Button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        disabled={isBusy}
                        onClick={() => handleDelete(venue.id)}
                      >
                        {deletingId === venue.id && (
                          <Loader2 className="size-3 animate-spin" />
                        )}
                        Confirmar exclusão
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Moderação de Lugares em Manaus
            </h1>
            <p className="text-sm text-muted-foreground">
              Aprove indicações da comunidade ou cadastre diretamente novos
              locais na vitrine.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" />
            Adicionar Lugar
          </Button>
          <Link
            href="/lugares"
            className={buttonVariants({ variant: "outline" })}
          >
            <ArrowLeft className="size-4" />
            Ver Vitrine
          </Link>
        </div>
      </div>

      {/* Resumo */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-amber-500/30 bg-amber-500/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-amber-800/80 dark:text-amber-200/80">
              Aguardando Moderação
            </CardDescription>
            <CardTitle className="text-2xl text-amber-700 dark:text-amber-300">
              {pendingVenues.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-emerald-500/30 bg-emerald-500/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-emerald-800/80 dark:text-emerald-200/80">
              Publicados na Vitrine
            </CardDescription>
            <CardTitle className="text-2xl text-emerald-700 dark:text-emerald-300">
              {approvedVenues.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Solicitações Rejeitadas</CardDescription>
            <CardTitle className="text-2xl text-muted-foreground">
              {rejectedVenues.length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Abas */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as VenueStatus)}
        className="space-y-4"
      >
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="pending" className="gap-1.5 px-4">
            Pendentes
            <Badge
              variant="secondary"
              className="px-1.5 py-0 text-[10px]"
            >
              {pendingVenues.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="approved" className="gap-1.5 px-4">
            Aprovados
            <Badge
              variant="secondary"
              className="px-1.5 py-0 text-[10px]"
            >
              {approvedVenues.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="rejected" className="gap-1.5 px-4">
            Rejeitados
            <Badge
              variant="secondary"
              className="px-1.5 py-0 text-[10px]"
            >
              {rejectedVenues.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4">
          {pendingVenues.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <CheckCircle2 className="mx-auto size-10 text-emerald-400/70" />
                <p className="mt-3 text-base font-semibold text-foreground">
                  Nenhuma solicitação pendente
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Todas as indicações enviadas pela comunidade já foram
                  analisadas.
                </p>
              </CardContent>
            </Card>
          ) : (
            pendingVenues.map(renderVenueCard)
          )}
        </TabsContent>

        <TabsContent value="approved" className="space-y-4">
          {approvedVenues.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Store className="mx-auto size-10 text-muted-foreground/60" />
                <p className="mt-3 text-base font-semibold text-foreground">
                  Nenhum lugar aprovado ainda
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Aprove uma solicitação pendente ou clique em &ldquo;Adicionar
                  Lugar&rdquo;.
                </p>
              </CardContent>
            </Card>
          ) : (
            approvedVenues.map(renderVenueCard)
          )}
        </TabsContent>

        <TabsContent value="rejected" className="space-y-4">
          {rejectedVenues.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <XCircle className="mx-auto size-10 text-muted-foreground/60" />
                <p className="mt-3 text-base font-semibold text-foreground">
                  Nenhuma solicitação rejeitada
                </p>
              </CardContent>
            </Card>
          ) : (
            rejectedVenues.map(renderVenueCard)
          )}
        </TabsContent>
      </Tabs>

      <VenueFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        mode="admin"
        currentUserId={currentUserId}
      />
    </div>
  );
}
