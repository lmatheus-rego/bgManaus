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
  Loader2,
  MapPin,
  Search,
  Trash2,
} from "lucide-react";
import { deleteEventAction } from "@/actions/competicoes";
import { MANAUS_NEIGHBORHOODS } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { CommunityEvent, Profile } from "@/types/database";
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
  "id" | "username" | "full_name" | "avatar_url" | "neighborhood"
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

type TimeFilter = "upcoming" | "past";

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
  return label
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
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
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const referenceTime = useMemo(
    () => new Date(initialNowIso).getTime(),
    [initialNowIso]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matches = events.filter((event) => {
      const eventTime = new Date(event.event_date).getTime();
      const isUpcoming = eventTime >= referenceTime;

      if (timeFilter === "upcoming" && !isUpcoming) return false;
      if (timeFilter === "past" && isUpcoming) return false;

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

    return matches.sort((a, b) => {
      const timeA = new Date(a.event_date).getTime();
      const timeB = new Date(b.event_date).getTime();
      return timeFilter === "upcoming" ? timeA - timeB : timeB - timeA;
    });
  }, [events, referenceTime, timeFilter, neighborhoodFilter, searchQuery]);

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
              Eventos de Board Games & RPG
            </h1>
            <p className="text-sm text-muted-foreground">
              Encontrões, one-shots de RPG, torneios e jogatinas em Manaus.
            </p>
          </div>
        </div>

        {currentUserId ? (
          <Button type="button" onClick={() => setCreateOpen(true)}>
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

      {/* Barra de Filtros */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Próximos vs Anteriores */}
          <div className="inline-flex w-full rounded-xl border border-border bg-muted/60 p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setTimeFilter("upcoming")}
              className={cn(
                "flex-1 rounded-lg px-4 py-1.5 text-sm font-medium transition-all sm:flex-initial",
                timeFilter === "upcoming"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Próximos
            </button>
            <button
              type="button"
              onClick={() => setTimeFilter("past")}
              className={cn(
                "flex-1 rounded-lg px-4 py-1.5 text-sm font-medium transition-all sm:flex-initial",
                timeFilter === "past"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Anteriores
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

      {/* Lista de Eventos */}
      {filteredEvents.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center">
            <CalendarDays className="mx-auto size-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              {timeFilter === "upcoming"
                ? "Nenhum evento próximo encontrado"
                : "Nenhum evento anterior encontrado"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {neighborhoodFilter !== "all" || searchQuery
                ? "Tente limpar os filtros de bairro ou busca para ver mais eventos."
                : timeFilter === "upcoming"
                  ? "Divulgue o próximo encontrão de Board Games ou RPG em Manaus!"
                  : "Ainda não há eventos passados registrados neste filtro."}
            </p>
            {(neighborhoodFilter !== "all" || searchQuery) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setNeighborhoodFilter("all");
                  setSearchQuery("");
                }}
              >
                Limpar filtros
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredEvents.map((event) => {
            const formatted = formatEventDateManaus(event.event_date);
            const organizerName =
              event.organizer?.full_name ||
              event.organizer?.username ||
              "Organizador";
            const canDelete = Boolean(
              currentUserId &&
                (event.organizer_id === currentUserId || isStaff)
            );
            const isPast =
              new Date(event.event_date).getTime() < referenceTime;

            return (
              <Card
                key={event.id}
                className={cn(
                  "flex flex-col justify-between overflow-hidden",
                  isPast && "opacity-90"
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
                    <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-primary/10 via-primary/5 to-amber-500/10 px-4 py-3">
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
                      {isPast && (
                        <Badge variant="secondary" className="shrink-0">
                          Realizado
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
                          <span className="font-semibold">
                            {event.venue_name}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            — {event.address} ({event.neighborhood})
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href={
                      event.organizer
                        ? `/perfil/${event.organizer.username}`
                        : "#"
                    }
                    className="group flex items-center gap-2 text-xs"
                  >
                    <Avatar size="sm">
                      <AvatarImage
                        src={event.organizer?.avatar_url ?? undefined}
                        alt={organizerName}
                      />
                      <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                        {getInitials(organizerName)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-muted-foreground">
                      Organizado por{" "}
                      <strong className="text-foreground group-hover:text-primary group-hover:underline">
                        @{event.organizer?.username ?? "organizador"}
                      </strong>
                    </span>
                  </Link>

                  <div className="flex flex-wrap items-center gap-2">
                    {event.external_link && (
                      <a
                        href={event.external_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        <ExternalLink className="size-3.5" />
                        Acessar Link
                      </a>
                    )}

                    {canDelete && (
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
                            size="icon-sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            title="Excluir evento"
                            onClick={() => setConfirmDeleteId(event.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {currentUserId && (
        <CreateEventDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          currentUserId={currentUserId}
        />
      )}
    </div>
  );
}
