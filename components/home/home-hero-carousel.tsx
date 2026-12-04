"use client";

import { useCallback, useEffect, useState } from "react";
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

const SLIDE_DURATION_MS = 6500;
const TICK_INTERVAL_MS = 50;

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
  const [progress, setProgress] = useState(0);

  const safeIndex = activeIndex >= totalSlides ? 0 : activeIndex;

  const selectSlide = useCallback(
    (index: number) => {
      const normalized = ((index % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(normalized);
      setProgress(0);
    },
    [totalSlides]
  );

  const goPrev = useCallback(() => {
    selectSlide(safeIndex - 1);
  }, [safeIndex, selectSlide]);

  const goNext = useCallback(() => {
    selectSlide(safeIndex + 1);
  }, [safeIndex, selectSlide]);

  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;

    const step = (TICK_INTERVAL_MS / SLIDE_DURATION_MS) * 100;
    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + step;
        if (next >= 100) {
          setActiveIndex((idx) => (idx + 1) % totalSlides);
          return 0;
        }
        return next;
      });
    }, TICK_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [totalSlides, isPaused]);

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      aria-roledescription="carousel"
      aria-label="Destaques e próximos eventos"
      className="bg-encontro-aguas relative overflow-hidden rounded-2xl border border-primary/30 shadow-md"
    >
      <div
        aria-hidden="true"
        className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-90"
      />

      <div className="relative z-10 p-5 pb-4 sm:p-6 sm:pb-4">
        {/* Viewport de altura fixa para evitar qualquer pulo de layout ao trocar de slide */}
        <div className="relative h-[430px] w-full overflow-hidden sm:h-[310px] lg:h-[268px]">
          {/* Slide 0: Comunidade & Mesas */}
          <div
            aria-hidden={safeIndex !== 0}
            className={cn(
              "absolute inset-0 flex flex-col justify-between gap-4 transition-all duration-700 ease-out lg:flex-row lg:items-center lg:justify-between",
              safeIndex === 0
                ? "z-10 translate-y-0 scale-100 opacity-100 pointer-events-auto"
                : "z-0 translate-y-2 scale-[0.985] opacity-0 pointer-events-none"
            )}
          >
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-mesa-aberta.png"
                alt="Mesa Aberta Manaus"
                className="size-20 shrink-0 object-contain drop-shadow-lg sm:size-24 lg:size-28"
              />
              <div className="max-w-xl space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Sparkles className="size-3.5" />
                  Mesa Aberta Manaus • Board Games &amp; RPG
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl lg:text-3xl">
                  Encontre sua próxima mesa de tabuleiro ou RPG em Manaus.
                </h1>
                <p className="text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
                  Crie partidas no seu bairro, ocupe vagas em mesas abertas,
                  negocie no Bazar sem frete e acompanhe o ranking oficial da
                  LABG.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/mesas/nova"
                tabIndex={safeIndex === 0 ? 0 : -1}
                className={cn(
                  buttonVariants({ size: "default" }),
                  "gap-1.5 bg-amber-500 font-bold text-stone-950 shadow-sm hover:bg-amber-400"
                )}
              >
                <PlusCircle className="size-4" />
                Criar Mesa
              </Link>
              <Link
                href="/mesas"
                tabIndex={safeIndex === 0 ? 0 : -1}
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

          {/* Slides dos Próximos Eventos */}
          {events.map((ev, idx) => {
            const slideIdx = idx + 1;
            const isActive = safeIndex === slideIdx;
            const { day, monthShort } = getEventDayMonthManaus(ev.event_date);

            return (
              <div
                key={ev.id}
                aria-hidden={!isActive}
                className={cn(
                  "absolute inset-0 grid grid-rows-[auto_1fr] items-center gap-4 transition-all duration-700 ease-out lg:grid-cols-[1.15fr_0.85fr] lg:grid-rows-1 lg:gap-6",
                  isActive
                    ? "z-10 translate-y-0 scale-100 opacity-100 pointer-events-auto"
                    : "z-0 translate-y-2 scale-[0.985] opacity-0 pointer-events-none"
                )}
              >
                <div className="flex min-w-0 flex-col justify-center space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                      <CalendarDays className="size-3.5" />
                      Próximo Evento em Manaus
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100">
                      <MapPin className="size-3 text-amber-300" />
                      {ev.neighborhood}
                    </span>
                  </div>

                  <h2 className="line-clamp-2 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
                    {ev.title}
                  </h2>

                  <p className="line-clamp-2 text-xs text-emerald-100/90 sm:text-sm">
                    {ev.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-amber-200">
                    <span className="capitalize">
                      {formatDateTimeManaus(ev.event_date)}
                    </span>
                    <span className="truncate text-emerald-100/90">
                      • {ev.venue_name}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href="/mesas/nova"
                      tabIndex={isActive ? 0 : -1}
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
                      tabIndex={isActive ? 0 : -1}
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
                      tabIndex={isActive ? 0 : -1}
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "sm" }),
                        "gap-1 text-amber-200 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      Ver Evento
                    </Link>
                    {ev.external_link && (
                      <a
                        href={ev.external_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={isActive ? 0 : -1}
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

                {/* Banner completo sem cortes (object-contain + fundo desfocado ambiente) */}
                <div className="relative h-full min-h-[150px] w-full overflow-hidden rounded-xl border border-white/20 bg-black/35 shadow-md">
                  {ev.banner_url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ev.banner_url}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 size-full scale-110 object-cover opacity-35 blur-md"
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ev.banner_url}
                        alt={ev.title}
                        className="relative z-10 size-full object-contain p-1.5"
                      />
                    </>
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-2 bg-black/20 p-4 text-center">
                      <CalendarDays className="size-10 text-amber-300/80" />
                      <p className="text-xs font-semibold text-white/90">
                        {ev.venue_name}
                      </p>
                    </div>
                  )}

                  <div className="absolute top-2.5 left-2.5 z-20 flex flex-col items-center rounded-lg border border-white/25 bg-stone-950/85 px-2.5 py-1 text-center text-white backdrop-blur-xs">
                    <span className="text-sm leading-none font-extrabold text-amber-300">
                      {day}
                    </span>
                    <span className="text-[10px] font-bold">{monthShort}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Controles do Carrossel */}
        {totalSlides > 1 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectSlide(0)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                  safeIndex === 0
                    ? "bg-amber-500 text-stone-950 shadow-xs"
                    : "bg-white/10 text-white/85 hover:bg-white/20"
                )}
              >
                Mesas &amp; Comunidade
              </button>
              {events.map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => selectSlide(idx + 1)}
                  className={cn(
                    "max-w-44 truncate rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                    safeIndex === idx + 1
                      ? "bg-amber-500 text-stone-950 shadow-xs"
                      : "bg-white/10 text-white/85 hover:bg-white/20"
                  )}
                >
                  {ev.title}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold tabular-nums text-white/75">
                {safeIndex + 1}/{totalSlides}
              </span>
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
          </div>
        )}
      </div>

      {/* Barra de Progresso entre transições automáticas */}
      {totalSlides > 1 && (
        <div
          aria-hidden="true"
          className="relative z-10 h-1 w-full overflow-hidden bg-white/15"
        >
          <div
            className={cn(
              "h-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-300 transition-[width,opacity] duration-75 ease-linear",
              isPaused ? "opacity-55" : "opacity-100"
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
    </section>
  );
}
