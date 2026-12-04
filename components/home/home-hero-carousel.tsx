"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  MapPin,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CommunityEvent } from "@/types/database";

interface HomeHeroCarouselProps {
  events: CommunityEvent[];
}

function formatDateTimeManaus(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Manaus",
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

function getEventDayMonthManaus(isoDate: string): {
  day: string;
  monthShort: string;
} {
  try {
    const date = new Date(isoDate);
    const day = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Manaus",
      day: "2-digit",
    }).format(date);
    const monthShort = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Manaus",
      month: "short",
    })
      .format(date)
      .replace(".", "")
      .toUpperCase();
    return { day, monthShort };
  } catch {
    return { day: "--", monthShort: "---" };
  }
}

export function HomeHeroCarousel({ events }: HomeHeroCarouselProps) {
  const totalSlides = 1 + events.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, 6000);
    return () => clearInterval(timer);
  }, [totalSlides, isPaused]);

  const safeIndex = activeIndex >= totalSlides ? 0 : activeIndex;
  const currentEvent = safeIndex === 0 ? null : events[safeIndex - 1] ?? null;

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  }

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="bg-encontro-aguas relative overflow-hidden rounded-2xl border border-primary/30 shadow-md"
    >
      <div
        aria-hidden="true"
        className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-90"
      />

      <div className="relative z-10 p-5 sm:p-6">
        {currentEvent ? (
          <div className="grid items-center gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <CalendarDays className="size-3.5" />
                  Próximo Evento em Manaus
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100">
                  <MapPin className="size-3 text-amber-300" />
                  {currentEvent.neighborhood}
                </span>
              </div>

              <h2 className="line-clamp-2 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {currentEvent.title}
              </h2>

              <p className="line-clamp-2 text-sm text-emerald-100/90">
                {currentEvent.description}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-amber-200">
                <span className="capitalize">
                  {formatDateTimeManaus(currentEvent.event_date)}
                </span>
                <span className="text-emerald-100/90">
                  • {currentEvent.venue_name}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Link
                  href="/mesas/nova"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "gap-1.5 bg-amber-500 font-bold text-stone-950 hover:bg-amber-400"
                  )}
                >
                  <PlusCircle className="size-4" />
                  Criar Mesa
                </Link>
                <Link
                  href="/mesas"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  )}
                >
                  <Compass className="size-4 text-emerald-300" />
                  Entrar em Mesa
                </Link>
                <Link
                  href="/eventos"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "gap-1 text-amber-200 hover:bg-white/10 hover:text-white"
                  )}
                >
                  Ver Evento
                </Link>
                {currentEvent.external_link && (
                  <a
                    href={currentEvent.external_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon-sm" }),
                      "border border-white/20 text-white hover:bg-white/15 hover:text-white"
                    )}
                    title="Abrir link do evento"
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Imagem correspondente do evento */}
            <div className="relative h-44 w-full overflow-hidden rounded-xl border border-white/20 bg-black/25 shadow-md sm:h-52">
              {currentEvent.banner_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={currentEvent.banner_url}
                  alt={currentEvent.title}
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 bg-black/20 p-4 text-center">
                  <CalendarDays className="size-10 text-amber-300/80" />
                  <p className="text-xs font-semibold text-white/90">
                    {currentEvent.venue_name}
                  </p>
                </div>
              )}

              {(() => {
                const { day, monthShort } = getEventDayMonthManaus(
                  currentEvent.event_date
                );
                return (
                  <div className="absolute top-2.5 left-2.5 flex flex-col items-center rounded-lg border border-white/25 bg-stone-950/80 px-2.5 py-1 text-center text-white backdrop-blur-xs">
                    <span className="text-sm leading-none font-extrabold text-amber-300">
                      {day}
                    </span>
                    <span className="text-[10px] font-bold">{monthShort}</span>
                  </div>
                );
              })()}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-mesa-aberta.png"
                alt="Mesa Aberta Manaus"
                className="size-20 shrink-0 object-contain drop-shadow-lg sm:size-24"
              />
              <div className="max-w-xl space-y-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Sparkles className="size-3.5" />
                  Mesa Aberta Manaus • Board Games &amp; RPG
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl lg:text-3xl">
                  Encontre sua próxima mesa de tabuleiro ou RPG em Manaus.
                </h1>
                <p className="text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
                  Crie partidas no seu bairro, entre em mesas abertas, negocie
                  no Bazar e acompanhe o ranking oficial da LABG.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/mesas/nova"
                className={cn(
                  buttonVariants({ size: "default" }),
                  "gap-1.5 bg-amber-500 font-bold text-stone-950 hover:bg-amber-400"
                )}
              >
                <PlusCircle className="size-4" />
                Criar Mesa
              </Link>
              <Link
                href="/mesas"
                className={cn(
                  buttonVariants({ variant: "outline", size: "default" }),
                  "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                )}
              >
                <Compass className="size-4 text-emerald-300" />
                Entrar em uma Mesa
              </Link>
            </div>
          </div>
        )}

        {/* Controles do Carrossel */}
        {totalSlides > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveIndex(0)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  safeIndex === 0
                    ? "bg-amber-500 text-stone-950"
                    : "bg-white/10 text-white/85 hover:bg-white/20"
                )}
              >
                Mesas &amp; Comunidade
              </button>
              {events.map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setActiveIndex(idx + 1)}
                  className={cn(
                    "max-w-44 truncate rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    safeIndex === idx + 1
                      ? "bg-amber-500 text-stone-950"
                      : "bg-white/10 text-white/85 hover:bg-white/20"
                  )}
                >
                  {ev.title}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Slide anterior"
                className="flex size-7 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Próximo slide"
                className="flex size-7 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
