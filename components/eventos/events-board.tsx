"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  FileText,
  Images,
  Loader2,
  MapPin,
  Paperclip,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { deleteEventAction } from "@/actions/competicoes";
import { MANAUS_NEIGHBORHOODS } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { CommunityEvent, Profile } from "@/types/database";
import { LabgAdminBadge } from "@/components/layout/labg-admin-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateEventDialog } from "./create-event-dialog";

export type EventOrganizerSummary = Pick<
  Profile,
  "id" | "username" | "full_name" | "avatar_url" | "neighborhood" | "role"
>;

export interface CommunityEventWithOrganizer extends CommunityEvent {
  organizer: EventOrganizerSummary | null;
}

interface EventsBoardProps {
  events: CommunityEventWithOrganizer[];
  currentUserId: string | null;
  isStaff: boolean;
  initialNowIso: string;
}

type TimeFilter = "upcoming" | "past" | "all";

function formatEventDateManaus(isoDate: string) {
  const date = new Date(isoDate);
  const fullDate = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Manaus",
  }).format(date);

  const time = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Manaus",
  }).format(date);

  const day = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    timeZone: "America/Manaus",
  }).format(date);

  const monthShort = new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    timeZone: "America/Manaus",
  })
    .format(date)
    .replace(".", "")
    .toUpperCase();

  return { fullDate, time, day, monthShort };
}

function getInitials(label: string) {
  return (
    label
      .replace(/^@/, "")
      .split(/[\s._-]+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "BG"
  );
}

export function EventsBoard({
  events,
  currentUserId,
  isStaff,
  initialNowIso,
}: EventsBoardProps) {
  const router = useRouter();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("upcoming");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [eventToEdit, setEventToEdit] =
    useState<CommunityEventWithOrganizer | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const referenceTime = useMemo(
    () => new Date(initialNowIso).getTime(),
    [initialNowIso]
  );

  const baseMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((event) => {
      if (
        neighborhoodFilter !== "all" &&
        event.neighborhood !== neighborhoodFilter
      ) {
        return false;
      }

      if (q) {
        const haystack =
          `${event.title} ${event.description} ${event.venue_name} ${event.neighborhood} ${event.address}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [events, neighborhoodFilter, searchQuery]);

  const upcomingEvents = useMemo(
    () =>
      baseMatches
        .filter((e) => new Date(e.event_date).getTime() >= referenceTime)
        .sort(
          (a, b) =>
            new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
        ),
    [baseMatches, referenceTime]
  );

  const pastEvents = useMemo(
    () =>
      baseMatches
        .filter((e) => new Date(e.event_date).getTime() < referenceTime)
        .sort(
          (a, b) =>
            new Date(b.event_date).getTime() - new Date(a.event_date).getTime()
        ),
    [baseMatches, referenceTime]
  );

  function openCreateDialog() {
    setEventToEdit(null);
    setDialogOpen(true);
  }

  function openEditDialog(event: CommunityEventWithOrganizer) {
    setEventToEdit(event);
    setDialogOpen(true);
  }

  async function handleDelete(eventId: string) {
    setDeletingId(eventId);
    try {
      const result = await deleteEventAction(eventId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Evento removido do mural.");
      setConfirmDeleteId(null);
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  function renderEventCard(event: CommunityEventWithOrganizer) {
    const formatted = formatEventDateManaus(event.event_date);
    const organizerUsername = event.organizer?.username ?? "organizador";
    const canManage = Boolean(
      currentUserId && (event.organizer_id === currentUserId || isStaff)
    );
    const isPast = new Date(event.event_date).getTime() < referenceTime;
    const gallery = event.gallery_urls ?? [];
    const attachments = event.attachments ?? [];

    return (
      <Card
        key={event.id}
        className={cn(
          "flex flex-col justify-between overflow-hidden",
          isPast && "border-border/80 bg-card/90"
        )}
      >
        <div>
          {/* Banner ou cabeçalho visual */}
          {event.banner_url ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border bg-muted/60 p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.banner_url}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 size-full scale-110 object-cover opacity-25 blur-md"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={event.banner_url}
                alt={event.title}
                className="relative z-10 size-full object-contain"
              />
              <div className="absolute top-3 left-3 z-20 flex flex-col items-center rounded-xl bg-card/95 px-2.5 py-1.5 text-center shadow-sm backdrop-blur-xs">
                <span className="text-lg leading-none font-extrabold text-primary">
                  {formatted.day}
                </span>
                <span className="mt-0.5 text-[10px] font-bold text-muted-foreground">
                  {formatted.monthShort}
                </span>
              </div>
              <Badge
                variant="secondary"
                className="absolute top-3 right-3 z-20 bg-card/95 backdrop-blur-xs"
              >
                <MapPin className="size-3 text-primary" />
                {event.neighborhood}
              </Badge>
            </div>
          ) : (
            <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-primary/10 via-primary/5 to-blue-700/10 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex flex-col items-center rounded-lg bg-card px-2.5 py-1 text-center shadow-xs">
                  <span className="text-base leading-none font-extrabold text-primary">
                    {formatted.day}
                  </span>
                  <span className="mt-0.5 text-[10px] font-bold text-muted-foreground">
                    {formatted.monthShort}
                  </span>
                </div>
                <span className="text-xs font-medium text-foreground capitalize">
                  {formatted.fullDate}
                </span>
              </div>
              <Badge variant="outline" className="bg-card">
                <MapPin className="size-3 text-primary" />
                {event.neighborhood}
              </Badge>
            </div>
          )}

          <CardHeader className="pt-4">
            <div className="flex items-start justify-between gap-2">
              <CardTitle className="text-lg leading-snug">
                {event.title}
              </CardTitle>
              {isPast ? (
                <Badge variant="secondary" className="shrink-0">
                  Realizado
                </Badge>
              ) : (
                <Badge className="shrink-0 bg-emerald-600 text-white">
                  Em breve
                </Badge>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-3 pt-0">
            <p className="line-clamp-4 whitespace-pre-line text-sm text-muted-foreground">
              {event.description}
            </p>

            <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="flex items-center gap-2 text-foreground">
                <Clock className="size-3.5 shrink-0 text-primary" />
                <span className="capitalize">{formatted.fullDate}</span>
                <span>•</span>
                <span className="font-semibold">
                  {formatted.time} (Manaus)
                </span>
              </div>
              <div className="flex items-start gap-2 text-foreground">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <div>
                  <span className="font-semibold">{event.venue_name}</span>{" "}
                  <span className="text-muted-foreground">
                    — {event.address} ({event.neighborhood})
                  </span>
                </div>
              </div>
            </div>

            {gallery.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/20 p-2.5">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                  <Images className="size-3.5 text-primary" />
                  Fotos do evento ({gallery.length})
                </p>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {gallery.slice(0, 8).map((photoUrl, idx) => (
                    <a
                      key={`${event.id}-gal-${idx}`}
                      href={photoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aspect-square overflow-hidden rounded-lg border border-border bg-card p-0.5 transition-opacity hover:opacity-85"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl}
                        alt={`${event.title} foto ${idx + 1}`}
                        className="size-full object-contain"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {attachments.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/20 p-2.5">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                  <Paperclip className="size-3.5 text-primary" />
                  Anexos ({attachments.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((att, idx) => (
                    <a
                      key={`${event.id}-att-${idx}`}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" }),
                        "max-w-full gap-1.5"
                      )}
                    >
                      <FileText className="size-3 shrink-0 text-primary" />
                      <span className="truncate">{att.name}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </div>

        <CardFooter className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href={
                event.organizer ? `/perfil/${event.organizer.username}` : "#"
              }
              className="group flex items-center gap-2"
            >
              <Avatar size="sm">
                <AvatarImage
                  src={event.organizer?.avatar_url ?? undefined}
                  alt={organizerUsername}
                />
                <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                  {getInitials(organizerUsername)}
                </AvatarFallback>
              </Avatar>
              <span className="text-muted-foreground">
                <strong className="text-foreground group-hover:text-primary group-hover:underline">
                  @{organizerUsername}
                </strong>
              </span>
            </Link>
            <LabgAdminBadge compact role={event.organizer?.role} />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {event.external_link && (
              <a
                href={event.external_link}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "outline",
                  size: "xs",
                })}
              >
                <ExternalLink className="size-3.5" />
                Link
              </a>
            )}

            {canManage && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => openEditDialog(event)}
                className="gap-1"
              >
                <Pencil className="size-3 text-primary" />
                {isStaff ? "Gerenciar / Mídia" : "Editar"}
              </Button>
            )}

            {canManage && (
              <>
                {confirmDeleteId === event.id ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={deletingId === event.id}
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      disabled={deletingId === event.id}
                      onClick={() => handleDelete(event.id)}
                    >
                      {deletingId === event.id && (
                        <Loader2 className="size-3 animate-spin" />
                      )}
                      Excluir
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    title="Excluir evento"
                    onClick={() => setConfirmDeleteId(event.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </>
            )}
          </div>
        </CardFooter>
      </Card>
    );
  }

  const activeSingleList =
    timeFilter === "upcoming" ? upcomingEvents : pastEvents;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarDays className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Eventos de Board Games &amp; RPG
            </h1>
            <p className="text-sm text-muted-foreground">
              Agenda de próximos eventos e histórico de encontros realizados em
              Manaus.
            </p>
          </div>
        </div>

        {currentUserId ? (
          <Button type="button" onClick={openCreateDialog}>
            <CalendarPlus className="size-4" />
            Publicar Evento
          </Button>
        ) : (
          <Link
            href="/login"
            className={buttonVariants({ variant: "default" })}
          >
            <CalendarPlus className="size-4" />
            Entrar para Publicar Evento
          </Link>
        )}
      </div>

      {/* Barra de Filtros: Separação clara Próximos vs Passados vs Todos */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Separar próximos eventos e eventos passados"
            className="inline-flex w-full flex-wrap rounded-xl border border-border bg-muted/60 p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={timeFilter === "upcoming"}
              onClick={() => setTimeFilter("upcoming")}
              className={cn(
                "flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:flex-initial sm:text-sm",
                timeFilter === "upcoming"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Próximos ({upcomingEvents.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeFilter === "past"}
              onClick={() => setTimeFilter("past")}
              className={cn(
                "flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:flex-initial sm:text-sm",
                timeFilter === "past"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Eventos Passados ({pastEvents.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeFilter === "all"}
              onClick={() => setTimeFilter("all")}
              className={cn(
                "flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:flex-initial sm:text-sm",
                timeFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Todos ({baseMatches.length})
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar evento ou local..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select
              value={neighborhoodFilter}
              onValueChange={(val) => {
                if (val) setNeighborhoodFilter(val);
              }}
            >
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue placeholder="Filtrar por bairro">
                  {neighborhoodFilter === "all"
                    ? "Todos os bairros"
                    : neighborhoodFilter}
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
        </CardContent>
      </Card>

      {/* Conteúdo separado por seção */}
      {timeFilter === "all" ? (
        <div className="space-y-8">
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h2 className="text-lg font-bold text-foreground">
                Próximos Eventos ({upcomingEvents.length})
              </h2>
            </div>
            {upcomingEvents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Nenhum evento futuro neste filtro.
              </p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {upcomingEvents.map(renderEventCard)}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h2 className="text-lg font-bold text-foreground">
                Eventos Passados ({pastEvents.length})
              </h2>
            </div>
            {pastEvents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Nenhum evento passado registrado neste filtro.
              </p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {pastEvents.map(renderEventCard)}
              </div>
            )}
          </section>
        </div>
      ) : activeSingleList.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center">
            <CalendarDays className="mx-auto size-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              {timeFilter === "upcoming"
                ? "Nenhum evento próximo encontrado"
                : "Nenhum evento passado encontrado"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {neighborhoodFilter !== "all" || searchQuery
                ? "Tente limpar os filtros de bairro ou busca para ver mais eventos."
                : timeFilter === "upcoming"
                  ? "Divulgue o próximo encontrão de Board Games ou RPG em Manaus!"
                  : "Ainda não há eventos passados registrados neste filtro."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {(neighborhoodFilter !== "all" || searchQuery) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setNeighborhoodFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Limpar filtros
                </Button>
              )}
              {timeFilter === "upcoming" && pastEvents.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTimeFilter("past")}
                >
                  Ver Eventos Passados ({pastEvents.length})
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {activeSingleList.map(renderEventCard)}
        </div>
      )}

      {currentUserId && (
        <CreateEventDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          currentUserId={currentUserId}
          isLabgAdmin={isStaff}
          eventToEdit={eventToEdit}
        />
      )}
    </div>
  );
}
