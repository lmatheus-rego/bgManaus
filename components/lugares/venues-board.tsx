"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AtSign,
  Clock,
  ExternalLink,
  Globe,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import {
  getNeighborhoodCoords,
  MANAUS_ZONES_AND_NEIGHBORHOODS,
  VENUE_SERVICES,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { Venue, VenueService } from "@/types/database";
import { ManausMap, type ManausMapMarker } from "@/components/map/manaus-map";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VenueFormDialog } from "./venue-form-dialog";
import {
  buildWhatsappHref,
  isVenueService,
  VENUE_SERVICE_BADGES,
} from "./venue-helpers";

interface VenuesBoardProps {
  venues: Venue[];
  myRequests: Venue[];
  currentUserId: string | null;
  isAdmin: boolean;
  pendingCount: number;
  initialSearch?: string;
}

type ServiceFilter = "all" | VenueService;
type ViewMode = "cards" | "map";

export function VenuesBoard({
  venues,
  myRequests,
  currentUserId,
  isAdmin,
  pendingCount,
  initialSearch = "",
}: VenuesBoardProps) {
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>("all");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"request" | "admin">("request");

  const filteredVenues = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return venues.filter((venue) => {
      if (
        serviceFilter !== "all" &&
        !venue.services.includes(serviceFilter)
      ) {
        return false;
      }

      if (
        neighborhoodFilter !== "all" &&
        venue.neighborhood !== neighborhoodFilter
      ) {
        return false;
      }

      if (query) {
        const haystack = [
          venue.name,
          venue.description,
          venue.neighborhood,
          venue.address,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [venues, serviceFilter, neighborhoodFilter, searchQuery]);

  const mapMarkers: ManausMapMarker[] = useMemo(() => {
    return filteredVenues.map((venue) => {
      const fallbackCoords = getNeighborhoodCoords(venue.neighborhood);
      const serviceLabels = venue.services
        .filter(isVenueService)
        .map((s) => VENUE_SERVICE_BADGES[s].shortLabel)
        .join(" • ");

      return {
        id: venue.id,
        kind: "venue",
        title: venue.name,
        subtitle: serviceLabels || undefined,
        neighborhood: venue.neighborhood,
        addressLabel: `${venue.address} — ${venue.neighborhood}`,
        lat: venue.latitude ?? fallbackCoords.lat,
        lng: venue.longitude ?? fallbackCoords.lng,
        href: `/lugares?q=${encodeURIComponent(venue.name)}`,
        badgeText: venue.neighborhood,
      };
    });
  }, [filteredVenues]);

  const hasActiveFilters =
    serviceFilter !== "all" ||
    neighborhoodFilter !== "all" ||
    searchQuery.trim().length > 0;

  function openDialog(mode: "request" | "admin") {
    setDialogMode(mode);
    setDialogOpen(true);
  }

  function clearFilters() {
    setServiceFilter("all");
    setNeighborhoodFilter("all");
    setSearchQuery("");
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-300">
            <Store className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Lugares & Luderias em Manaus
            </h1>
            <p className="text-sm text-muted-foreground">
              Lojas, aluguel de jogos, luderias e espaços para Board Games & RPG.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentUserId ? (
            <Button
              type="button"
              variant={isAdmin ? "outline" : "default"}
              onClick={() => openDialog("request")}
            >
              <Plus className="size-4" />
              Solicitar inclusão de lugar
            </Button>
          ) : (
            <Link
              href="/login?redirect=/lugares"
              className={buttonVariants({ variant: "default" })}
            >
              <Plus className="size-4" />
              Solicitar inclusão de lugar
            </Link>
          )}

          {isAdmin && (
            <>
              <Button type="button" onClick={() => openDialog("admin")}>
                <ShieldCheck className="size-4" />
                Adicionar Lugar (Admin)
              </Button>
              <Link
                href="/admin/lugares"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "gap-2 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
                )}
              >
                <ShieldCheck className="size-4" />
                Moderação
                {pendingCount > 0 && (
                  <Badge className="bg-amber-500 px-1.5 py-0 text-[10px] font-bold text-amber-950">
                    {pendingCount}
                  </Badge>
                )}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Filtros e Alternância Cards / Mapa */}
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Filtro por Serviço */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setServiceFilter("all")}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                  serviceFilter === "all"
                    ? "border-primary bg-primary/20 text-primary"
                    : "border-border bg-background/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                Todos
              </button>
              {VENUE_SERVICES.map((svc) => (
                <button
                  key={svc.value}
                  type="button"
                  onClick={() => setServiceFilter(svc.value)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    serviceFilter === svc.value
                      ? "border-primary bg-primary/20 text-primary"
                      : "border-border bg-background/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {svc.label}
                </button>
              ))}
            </div>

            {/* Alternância Cards vs Mapa */}
            <div className="inline-flex w-full rounded-xl border border-border bg-muted/50 p-1 sm:w-auto">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={cn(
                  "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
                  viewMode === "cards"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="size-3.5" />
                Vitrine em Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={cn(
                  "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
                  viewMode === "map"
                    ? "bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <MapIcon className="size-3.5" />
                Mapa de Manaus
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-12">
            {/* Busca por nome ou descrição */}
            <div className="relative md:col-span-7">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome, descrição, jogos ou endereço..."
                className="pl-9"
              />
            </div>

            {/* Filtro por Bairro (63 bairros agrupados por zona) */}
            <div className="md:col-span-5">
              <Select
                value={neighborhoodFilter}
                onValueChange={(val) => {
                  if (val) setNeighborhoodFilter(val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos os bairros">
                    {neighborhoodFilter === "all"
                      ? "Todos os bairros de Manaus"
                      : neighborhoodFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os bairros de Manaus</SelectItem>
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
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              <span>
                Exibindo {filteredVenues.length} de {venues.length}{" "}
                {venues.length === 1 ? "lugar" : "lugares"}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={clearFilters}
                className="gap-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                Limpar filtros
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Conteúdo Principal: Vitrine ou Mapa */}
      {filteredVenues.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Store className="mx-auto size-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              {venues.length === 0
                ? "Nenhum lugar publicado ainda"
                : "Nenhum lugar encontrado com esses filtros"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {venues.length === 0
                ? "Conhece uma loja, luderia ou espaço de RPG em Manaus? Seja o primeiro a sugerir!"
                : "Tente limpar os filtros ou buscar por outro bairro."}
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="mt-4"
              >
                Limpar filtros
              </Button>
            ) : (
              currentUserId && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openDialog("request")}
                  className="mt-4"
                >
                  <Plus className="size-4" />
                  Solicitar inclusão de lugar
                </Button>
              )
            )}
          </CardContent>
        </Card>
      ) : viewMode === "map" ? (
        <ManausMap
          markers={mapMarkers}
          heightClassName="h-[480px]"
          showFilterBar={false}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredVenues.map((venue) => {
            const whatsappHref = buildWhatsappHref(venue.phone_whatsapp);
            const hasContacts = Boolean(
              whatsappHref || venue.instagram_url || venue.website_url
            );

            return (
              <Card
                key={venue.id}
                id={`venue-${venue.id}`}
                className="flex flex-col overflow-hidden transition-transform hover:-translate-y-0.5"
              >
                {/* Foto / Banner */}
                {venue.image_url ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={venue.image_url}
                      alt={venue.name}
                      className="size-full object-cover"
                    />
                    <div className="absolute right-2.5 bottom-2.5">
                      <Badge className="border border-border/80 bg-background/85 text-foreground backdrop-blur-sm">
                        <MapPin className="size-3 text-primary" />
                        {venue.neighborhood}
                      </Badge>
                    </div>
                  </div>
                ) : (
                  <div className="bg-encontro-aguas relative flex aspect-[16/7] w-full items-center justify-between border-b border-border px-5">
                    <div className="flex size-12 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-700 dark:text-sky-300">
                      <Store className="size-6" />
                    </div>
                    <Badge className="border border-border/80 bg-background/85 text-foreground backdrop-blur-sm">
                      <MapPin className="size-3 text-primary" />
                      {venue.neighborhood}
                    </Badge>
                  </div>
                )}

                <CardHeader className="space-y-2 pb-2">
                  <div className="flex flex-wrap gap-1.5">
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
                  <CardTitle className="text-lg leading-snug">
                    {venue.name}
                  </CardTitle>
                </CardHeader>

                <CardContent className="flex-1 space-y-3 text-sm">
                  <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {venue.description}
                  </p>

                  <div className="space-y-1.5 rounded-lg border border-border/70 bg-background/50 p-2.5 text-xs">
                    <div className="flex items-start gap-2 text-foreground">
                      <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <span>
                        {venue.address} •{" "}
                        <strong className="font-semibold">
                          {venue.neighborhood}
                        </strong>
                      </span>
                    </div>
                    {venue.opening_hours && (
                      <div className="flex items-start gap-2 text-muted-foreground">
                        <Clock className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
                        <span>{venue.opening_hours}</span>
                      </div>
                    )}
                  </div>
                </CardContent>

                {hasContacts && (
                  <CardFooter className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "xs" }),
                          "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                        )}
                      >
                        <MessageCircle className="size-3.5" />
                        WhatsApp
                      </a>
                    )}
                    {venue.instagram_url && (
                      <a
                        href={venue.instagram_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          buttonVariants({ variant: "outline", size: "xs" }),
                          "border-pink-500/35 bg-pink-500/10 text-pink-300 hover:bg-pink-500/20"
                        )}
                      >
                        <AtSign className="size-3.5" />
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
                          "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20"
                        )}
                      >
                        <Globe className="size-3.5" />
                        Site
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Seção discreta: Minhas solicitações enviadas */}
      {myRequests.length > 0 && (
        <Card className="border-border/70 bg-card/60">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-foreground">
              Minhas solicitações enviadas ({myRequests.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Acompanhe o status dos lugares que você indicou para a comunidade.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border/70 bg-background/50 px-3 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {req.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {req.neighborhood} • {req.address}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "w-fit shrink-0 text-[11px]",
                    req.status === "pending"
                      ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : "border-destructive/40 bg-destructive/15 text-destructive"
                  )}
                >
                  {req.status === "pending"
                    ? "Pendente de aprovação"
                    : "Rejeitado"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {currentUserId && (
        <VenueFormDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          mode={dialogMode}
          currentUserId={currentUserId}
        />
      )}
    </div>
  );
}
