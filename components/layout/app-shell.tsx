"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  HeartHandshake,
  Home,
  LogOut,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Timer,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { BrandLogo } from "@/components/layout/brand-logo";
import { NotificationBell } from "@/components/layout/notification-bell";
import { PlayerAvatar } from "@/components/layout/player-avatar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { FloatingTimerBar } from "@/components/partidas/floating-timer-bar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { NotificationItem, Profile } from "@/types/database";

interface AppShellProps {
  profile: Profile | null;
  isAuthenticated: boolean;
  userId?: string | null;
  fallbackEmail?: string | null;
  initialNotifications?: NotificationItem[];
  children: React.ReactNode;
}

const PORTAL_NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home },
  { href: "/mesas", label: "Mesas", icon: Users },
  { href: "/match", label: "Match", icon: HeartHandshake },
  { href: "/partidas", label: "Partidas", icon: Timer },
  { href: "/bazar", label: "Bazar", icon: ShoppingBag },
  { href: "/ranking", label: "Ranking LABG", icon: Trophy },
  { href: "/eventos", label: "Eventos", icon: CalendarDays },
  { href: "/lugares", label: "Lugares", icon: Store },
] as const;

export function AppShell({
  profile,
  isAuthenticated,
  userId,
  fallbackEmail,
  initialNotifications = [],
  children,
}: AppShellProps) {
  const pathname = usePathname();

  const isAdmin = profile?.role === "admin";
  const isStaff =
    profile?.role === "admin" || profile?.role === "organizer";

  // Painel superior direito exibe apenas o apelido + avatar
  const nickname =
    profile?.username ||
    (fallbackEmail ? fallbackEmail.split("@")[0] : "jogador");

  function isActivePath(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header estilo Portal (Identidade Amazônica) */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 md:h-16 md:gap-3 lg:px-8">
          <Link
            href="/"
            className="shrink-0 transition-opacity hover:opacity-90"
          >
            <BrandLogo size="md" />
          </Link>

          {/* Painel do Jogador Logado: tema + sininho + avatar e apelido */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            {isAuthenticated ? (
              <>
                {userId && (
                  <NotificationBell
                    userId={userId}
                    initialNotifications={initialNotifications}
                  />
                )}
                <Link
                  href="/mesas/nova"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "hidden gap-1.5 font-semibold sm:inline-flex"
                  )}
                >
                  <Plus className="size-4" />
                  <span>Nova Mesa</span>
                </Link>
                <Link
                  href="/mensagens"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "hidden lg:inline-flex",
                    isActivePath("/mensagens") && "bg-primary/15 text-primary"
                  )}
                >
                  <MessageSquare className="size-4" />
                  <span>Mensagens</span>
                </Link>

                {isStaff && (
                  <Link
                    href="/admin/competicoes"
                    className="hidden items-center sm:inline-flex"
                  >
                    <Badge
                      variant="outline"
                      className="gap-1 border-blue-600/35 bg-blue-600/10 text-blue-800 hover:bg-blue-600/20 dark:text-blue-200"
                    >
                      <ShieldCheck className="size-3.5" />
                      {isAdmin ? "Admin" : "Organizador"}
                    </Badge>
                  </Link>
                )}

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        className="h-9 gap-2 rounded-full border border-border/80 bg-background/60 px-1.5 hover:bg-muted sm:pr-3"
                      />
                    }
                  >
                    <PlayerAvatar
                      name={nickname}
                      avatarUrl={profile?.avatar_url}
                      avatarPreset={profile?.avatar_preset}
                      size="sm"
                    />
                    <span className="hidden max-w-28 truncate text-xs font-semibold text-foreground sm:inline sm:text-sm">
                      {nickname}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="flex flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          @{nickname}
                        </span>
                      </DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      render={
                        <Link href="/meu-perfil" className="cursor-pointer" />
                      }
                    >
                      <User className="size-4" />
                      Meu Perfil
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      render={
                        <Link href="/mensagens" className="cursor-pointer" />
                      }
                    >
                      <MessageSquare className="size-4" />
                      Mensagens
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      render={
                        <Link href="/mesas/nova" className="cursor-pointer" />
                      }
                    >
                      <MapPin className="size-4" />
                      Criar Mesa
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="md:hidden" />
                    <DropdownMenuItem
                      className="md:hidden"
                      render={
                        <Link href="/ranking" className="cursor-pointer" />
                      }
                    >
                      <Trophy className="size-4" />
                      Ranking LABG
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="md:hidden"
                      render={
                        <Link href="/eventos" className="cursor-pointer" />
                      }
                    >
                      <CalendarDays className="size-4" />
                      Eventos
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="md:hidden"
                      render={
                        <Link href="/lugares" className="cursor-pointer" />
                      }
                    >
                      <Store className="size-4" />
                      Lugares &amp; Luderias
                    </DropdownMenuItem>
                    {isStaff && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          render={
                            <Link
                              href="/admin/competicoes"
                              className="cursor-pointer"
                            />
                          }
                        >
                          <Trophy className="size-4 text-amber-400" />
                          Admin Competições LABG
                        </DropdownMenuItem>
                      </>
                    )}
                    {isAdmin && (
                      <DropdownMenuItem
                        render={
                          <Link
                            href="/admin/lugares"
                            className="cursor-pointer"
                          />
                        }
                      >
                        <Store className="size-4 text-primary" />
                        Admin Lugares em Manaus
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      className="cursor-pointer"
                      onClick={() => {
                        void signOutAction();
                      }}
                    >
                      <LogOut className="size-4" />
                      Sair da Conta
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Entrar
                </Link>
                <Link
                  href="/cadastro"
                  className={buttonVariants({ variant: "default", size: "sm" })}
                >
                  Criar Conta
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Faixa 2: Barra de Navegação Portal (Desktop) */}
        <div className="hidden border-t border-border/70 bg-background/70 md:block">
          <nav
            aria-label="Navegação principal"
            className="mx-auto flex h-11 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
          >
            <div className="flex items-center gap-1">
              {PORTAL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all",
                      active
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
              {isAuthenticated && (
                <Link
                  href="/meu-perfil"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all",
                    isActivePath("/meu-perfil")
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <User className="size-4" />
                  Meu Perfil
                </Link>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900/80 dark:text-blue-300/90">
              <MapPin className="size-3.5 text-primary" />
              Manaus / AM
            </span>
          </nav>
        </div>

        {/* Faixa 2 (Mobile): Pílulas horizontais para acesso direto a todas as seções */}
        <div className="border-t border-border/70 bg-background/85 md:hidden">
          <nav
            aria-label="Acesso rápido às seções"
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 py-2"
          >
            {PORTAL_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </Link>
              );
            })}
            {isAuthenticated && (
              <Link
                href="/mensagens"
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all",
                  isActivePath("/mensagens")
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                <MessageSquare className="size-3.5" />
                Mensagens
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Conteúdo Principal com transição suave por rota */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 md:pb-10 lg:px-8">
        <div key={pathname} className="animate-page-enter">
          {children}
        </div>
      </main>

      {/* Footer Desktop */}
      <footer className="hidden border-t border-border bg-card/80 py-5 text-xs text-muted-foreground md:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <p className="font-medium text-foreground/85">
            Mesa Aberta Manaus — Board Games &amp; RPG em Manaus/AM • Parceria
            LABG (Liga Amazonense de Board Game).
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {PORTAL_NAV_ITEMS.slice(1).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-primary"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>

      {/* Cronômetro flutuante de partida em andamento */}
      <FloatingTimerBar />

      {/* Bottom Navigation Mobile (5 atalhos ergonômicos) */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold transition-colors",
            isActivePath("/") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Home className="size-5" />
          <span>Início</span>
        </Link>
        <Link
          href="/mesas"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold transition-colors",
            isActivePath("/mesas") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Users className="size-5" />
          <span>Mesas</span>
        </Link>
        <Link
          href="/match"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold transition-colors",
            isActivePath("/match") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <HeartHandshake className="size-5" />
          <span>Match</span>
        </Link>
        <Link
          href="/lugares"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold transition-colors",
            isActivePath("/lugares") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Store className="size-5" />
          <span>Lugares</span>
        </Link>
        <Link
          href={isAuthenticated ? "/meu-perfil" : "/login"}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-semibold transition-colors",
            isActivePath("/meu-perfil") || isActivePath("/login")
              ? "text-primary"
              : "text-muted-foreground"
          )}
        >
          <User className="size-5" />
          <span>{isAuthenticated ? "Perfil" : "Entrar"}</span>
        </Link>
      </nav>
    </div>
  );
}
