"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  HeartHandshake,
  MapPin,
  PlusCircle,
  ShoppingBag,
  Store,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CommunityEvent } from "@/types/database";

interface HomeHeroCarouselProps {
  events: CommunityEvent[];
}

interface FeatureSlideConfig {
  id: string;
  tabLabel: string;
  badgeText: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  backgroundGradient: string;
  badgeClassName: string;
  primaryCta: {
    label: string;
    href: string;
    className: string;
    icon: LucideIcon;
  };
  secondaryCta?: {
    label: string;
    href: string;
  };
  icon: LucideIcon;
}

const SLIDE_DURATION_MS = 6500;
const TICK_INTERVAL_MS = 50;

const EVENT_SLIDE_GRADIENT =
  "linear-gradient(125deg, #2c1638 0%, #581c3a 55%, #7c2d12 100%)";

const FEATURE_SLIDES: FeatureSlideConfig[] = [
  {
    id: "mesas",
    tabLabel: "Mesas",
    badgeText: "Mesas Presenciais",
    title: "Encontre ou crie sua mesa em Manaus",
    description:
      "Monte partidas de Board Games e RPG no seu bairro com vagas e chat em tempo real.",
    imageSrc: "/banners/banner-mesas.jpg",
    imageAlt: "Ilustração de mesa de board games e dados de RPG na Amazônia",
    backgroundGradient:
      "linear-gradient(125deg, #0d3320 0%, #195935 55%, #0f3d26 100%)",
    badgeClassName: "border-emerald-300/40 bg-emerald-400/20 text-emerald-100",
    primaryCta: {
      label: "Criar Mesa",
      href: "/mesas/nova",
      className: "bg-amber-500 text-stone-950 hover:bg-amber-400",
      icon: PlusCircle,
    },
    secondaryCta: {
      label: "Ver Mesas",
      href: "/mesas",
    },
    icon: Users,
  },
  {
    id: "match",
    tabLabel: "Match",
    badgeText: "Match de Jogadores",
    title: "Dê match com quem joga nos seus horários",
    description:
      "Conecte-se por dias livres, temáticas, mecânicas (ou Versátil) e jogos em comum.",
    imageSrc: "/banners/banner-match.jpg",
    imageAlt: "Ilustração de match entre jogadores de tabuleiro",
    backgroundGradient:
      "linear-gradient(125deg, #2e1065 0%, #5b21b6 55%, #7c3aed 100%)",
    badgeClassName: "border-fuchsia-300/40 bg-fuchsia-400/20 text-fuchsia-100",
    primaryCta: {
      label: "Ver Meus Matches",
      href: "/match",
      className: "bg-amber-400 text-stone-950 hover:bg-amber-300",
      icon: HeartHandshake,
    },
    secondaryCta: {
      label: "Meu Perfil",
      href: "/meu-perfil",
    },
    icon: HeartHandshake,
  },
  {
    id: "partidas",
    tabLabel: "Partidas",
    badgeText: "Diário & Cronômetro",
    title: "Conte o tempo e registre cada partida",
    description:
      "Dê o play ao vivo estilo Ludohall, pause quando precisar e acompanhe suas horas na mesa.",
    imageSrc: "/banners/banner-partidas.jpg",
    imageAlt: "Ilustração de cronômetro de partida e troféu de vencedor",
    backgroundGradient:
      "linear-gradient(125deg, #0a2e38 0%, #0e5a6d 55%, #0f766e 100%)",
    badgeClassName: "border-cyan-300/40 bg-cyan-400/20 text-cyan-100",
    primaryCta: {
      label: "Abrir Cronômetro",
      href: "/partidas",
      className: "bg-cyan-300 text-stone-950 hover:bg-cyan-200",
      icon: Timer,
    },
    icon: Timer,
  },
  {
    id: "bazar",
    tabLabel: "Bazar",
    badgeText: "Bazar Manauara",
    title: "Compre, venda e troque jogos sem frete",
    description:
      "Negocie Board Games e livros de RPG direto com jogadores de Manaus no chat privado.",
    imageSrc: "/banners/banner-bazar.jpg",
    imageAlt: "Ilustração de bazar e troca de jogos e livros de RPG",
    backgroundGradient:
      "linear-gradient(125deg, #5c2408 0%, #9a3412 55%, #c2410c 100%)",
    badgeClassName: "border-amber-300/40 bg-amber-400/20 text-amber-100",
    primaryCta: {
      label: "Abrir Bazar",
      href: "/bazar",
      className: "bg-amber-400 text-stone-950 hover:bg-amber-300",
      icon: ShoppingBag,
    },
    icon: ShoppingBag,
  },
  {
    id: "lugares",
    tabLabel: "Lugares",
    badgeText: "Lugares & Luderias",
    title: "Onde jogar, comprar e alugar em Manaus",
    description:
      "Explore luderias, lojas e espaços de RPG da cidade ou sugira novos pontos de encontro.",
    imageSrc: "/banners/banner-lugares.jpg",
    imageAlt: "Ilustração de luderia aconchegante em Manaus",
    backgroundGradient:
      "linear-gradient(125deg, #172554 0%, #1e3a8a 55%, #0369a1 100%)",
    badgeClassName: "border-sky-300/40 bg-sky-400/20 text-sky-100",
    primaryCta: {
      label: "Explorar Lugares",
      href: "/lugares",
      className: "bg-sky-300 text-stone-950 hover:bg-sky-200",
      icon: Store,
    },
    icon: Store,
  },
];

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
  const totalSlides = FEATURE_SLIDES.length + events.length;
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
      aria-label="Recursos do portal e próximos eventos"
      className="relative overflow-hidden rounded-2xl border border-white/15 bg-stone-950 shadow-lg"
    >
      {/* Fundos com transição suave de cor própria para cada recurso e evento */}
      {FEATURE_SLIDES.map((slide, idx) => (
        <div
          key={`bg-${slide.id}`}
          aria-hidden="true"
          style={{ background: slide.backgroundGradient }}
          className={cn(
            "pointer-events-none absolute inset-0 transition-opacity duration-700 ease-out",
            safeIndex === idx ? "opacity-100" : "opacity-0"
          )}
        />
      ))}
      {events.length > 0 && (
        <div
          aria-hidden="true"
          style={{ background: EVENT_SLIDE_GRADIENT }}
          className={cn(
            "pointer-events-none absolute inset-0 transition-opacity duration-700 ease-out",
            safeIndex >= FEATURE_SLIDES.length ? "opacity-100" : "opacity-0"
          )}
        />
      )}

      <div
        aria-hidden="true"
        className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-75"
      />

      <div className="relative z-10 p-4 pb-3 sm:p-6 sm:pb-4">
        {/* Viewport de altura fixa para eliminar pulos no layout */}
        <div className="relative h-[375px] w-full overflow-hidden sm:h-[295px] lg:h-[268px]">
          {/* Slides dos 5 Recursos Principais */}
          {FEATURE_SLIDES.map((slide, idx) => {
            const isActive = safeIndex === idx;
            const BadgeIcon = slide.icon;
            const PrimaryIcon = slide.primaryCta.icon;

            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={cn(
                  "absolute inset-0 grid grid-rows-[auto_1fr] items-center gap-3.5 transition-all duration-700 ease-out lg:grid-cols-[1.08fr_0.92fr] lg:grid-rows-1 lg:gap-6",
                  isActive
                    ? "pointer-events-auto z-10 translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none z-0 translate-y-2 scale-[0.985] opacity-0"
                )}
              >
                <div className="flex min-w-0 flex-col justify-center space-y-2.5">
                  <div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs",
                        slide.badgeClassName
                      )}
                    >
                      <BadgeIcon className="size-3.5" />
                      {slide.badgeText}
                    </span>
                  </div>

                  <h2 className="line-clamp-2 text-lg font-extrabold tracking-tight text-white sm:text-2xl lg:text-3xl">
                    {slide.title}
                  </h2>

                  <p className="line-clamp-2 max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
                    {slide.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href={slide.primaryCta.href}
                      tabIndex={isActive ? 0 : -1}
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "gap-1.5 font-bold shadow-sm",
                        slide.primaryCta.className
                      )}
                    >
                      <PrimaryIcon className="size-4" />
                      {slide.primaryCta.label}
                    </Link>

                    {slide.secondaryCta && (
                      <Link
                        href={slide.secondaryCta.href}
                        tabIndex={isActive ? 0 : -1}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                        )}
                      >
                        {slide.secondaryCta.label}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Banner artístico sem cortes */}
                <div className="relative h-full min-h-[150px] w-full overflow-hidden rounded-xl border border-white/20 bg-black/25 shadow-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageSrc}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 size-full scale-110 object-cover opacity-35 blur-md"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageSrc}
                    alt={slide.imageAlt}
                    className="relative z-10 size-full object-contain p-1"
                  />
                </div>
              </div>
            );
          })}

          {/* Slides dos Próximos Eventos */}
          {events.map((ev, idx) => {
            const slideIdx = FEATURE_SLIDES.length + idx;
            const isActive = safeIndex === slideIdx;
            const { day, monthShort } = getEventDayMonthManaus(ev.event_date);

            return (
              <div
                key={ev.id}
                aria-hidden={!isActive}
                className={cn(
                  "absolute inset-0 grid grid-rows-[auto_1fr] items-center gap-3.5 transition-all duration-700 ease-out lg:grid-cols-[1.08fr_0.92fr] lg:grid-rows-1 lg:gap-6",
                  isActive
                    ? "pointer-events-auto z-10 translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none z-0 translate-y-2 scale-[0.985] opacity-0"
                )}
              >
                <div className="flex min-w-0 flex-col justify-center space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
                      <CalendarDays className="size-3.5" />
                      Próximo Evento em Manaus
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/90">
                      <MapPin className="size-3 text-amber-300" />
                      {ev.neighborhood}
                    </span>
                  </div>

                  <h2 className="line-clamp-2 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
                    {ev.title}
                  </h2>

                  <p className="line-clamp-2 text-xs text-white/85 sm:text-sm">
                    {ev.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-amber-200">
                    <span className="capitalize">
                      {formatDateTimeManaus(ev.event_date)}
                    </span>
                    <span className="truncate text-white/80">
                      • {ev.venue_name}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      href="/mesas/nova"
                      tabIndex={isActive ? 0 : -1}
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "gap-1.5 bg-amber-400 font-bold text-stone-950 hover:bg-amber-300"
                      )}
                    >
                      <PlusCircle className="size-4" />
                      Criar Mesa
                    </Link>
                    <Link
                      href="/eventos"
                      tabIndex={isActive ? 0 : -1}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "gap-1.5 border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                      )}
                    >
                      <Compass className="size-4 text-amber-300" />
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

                {/* Banner completo do evento sem cortes */}
                <div className="relative h-full min-h-[150px] w-full overflow-hidden rounded-xl border border-white/20 bg-black/30 shadow-lg">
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
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/15 pt-3">
          <div className="no-scrollbar flex flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto">
            {FEATURE_SLIDES.map((slide, idx) => {
              const Icon = slide.icon;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => selectSlide(idx)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                    safeIndex === idx
                      ? "bg-white text-stone-950 shadow-xs"
                      : "bg-white/10 text-white/85 hover:bg-white/20"
                  )}
                >
                  <Icon className="size-3" />
                  {slide.tabLabel}
                </button>
              );
            })}

            {events.map((ev, idx) => {
              const slideIdx = FEATURE_SLIDES.length + idx;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => selectSlide(slideIdx)}
                  className={cn(
                    "inline-flex max-w-44 shrink-0 items-center gap-1 truncate rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                    safeIndex === slideIdx
                      ? "bg-amber-400 text-stone-950 shadow-xs"
                      : "bg-white/10 text-white/85 hover:bg-white/20"
                  )}
                >
                  <CalendarDays className="size-3 shrink-0" />
                  <span className="truncate">{ev.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] font-semibold tabular-nums text-white/80">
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
      </div>

      {/* Barra de Progresso entre transições automáticas */}
      <div
        aria-hidden="true"
        className="relative z-10 h-1 w-full overflow-hidden bg-white/15"
      >
        <div
          className={cn(
            "h-full bg-gradient-to-r from-white via-amber-300 to-emerald-300 transition-[width,opacity] duration-75 ease-linear",
            isPaused ? "opacity-55" : "opacity-100"
          )}
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>
    </section>
  );
}
