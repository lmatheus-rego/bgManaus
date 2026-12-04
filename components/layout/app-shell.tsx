"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Dice5,
  Home,
  LogOut,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { signOutAction } from "@/actions/auth";
import { PlayerAvatar } from "@/components/layout/player-avatar";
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
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

interface AppShellProps {
  profile: Profile | null;
  isAuthenticated: boolean;
  fallbackEmail?: string | null;
  children: React.ReactNode;
}

const PORTAL_NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home },
  { href: "/mesas", label: "Mesas", icon: Users },
  { href: "/bazar", label: "Bazar", icon: ShoppingBag },
  { href: "/ranking", label: "Ranking LABG", icon: Trophy },
  { href: "/eventos", label: "Eventos", icon: CalendarDays },
  { href: "/lugares", label: "Lugares", icon: Store },
] as const;

export function AppShell({
  profile,
  isAuthenticated,
  fallbackEmail,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [globalSearch, setGlobalSearch] = useState("");
  const [searchTarget, setSearchTarget] = useState<"mesas" | "bazar">("mesas");

  const isAdmin = profile?.role === "admin";
  const isStaff =
    profile?.role === "admin" || profile?.role === "organizer";

  const displayName =
    profile?.full_name ||
    profile?.username ||
    (fallbackEmail ? fallbackEmail.split("@")[0] : "Jogador(a)");

  function isActivePath(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = globalSearch.trim();
    if (!term) {
      router.push(searchTarget === "mesas" ? "/mesas" : "/bazar");
      return;
    }
    if (searchTarget === "mesas") {
      router.push(`/mesas?jogo=${encodeURIComponent(term)}`);
    } else {
      router.push(`/bazar?q=${encodeURIComponent(term)}`);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header estilo Portal (Ludopedia + Identidade Amazônica) */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        {/* Faixa 1: Marca, Busca Global e Painel do Jogador */}
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
          >
            <div className="flex size-10 items-center justify-center rounded-xl border border-amber-500/40 bg-gradient-to-br from-emerald-600 to-emerald-900 text-amber-300 shadow-sm">
              <Dice5 className="size-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-foreground">
                  BG Manaus
                </span>
                <span className="hidden rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase sm:inline-block">
                  LABG
                </span>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Portal Board Game • AM
              </span>
            </div>
          </Link>

          {/* Busca Global (Desktop/Tablet) */}
          <form
            onSubmit={handleGlobalSearch}
            className="hidden max-w-md flex-1 items-center gap-1.5 rounded-xl border border-border bg-background/80 p-1 md:flex"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Buscar jogo nas mesas ou bazar..."
                className="h-8 border-0 bg-transparent pl-8 text-sm shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="flex items-center gap-1 pr-0.5">
              <button
                type="button"
                onClick={() => setSearchTarget("mesas")}
                className={cn(
                  "rounded-lg px-2 py-1 text-[11px] font-medium transition-colors",
                  searchTarget === "mesas"
                    ? "bg-primary/20 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Mesas
              </button>
              <button
                type="button"
                onClick={() => setSearchTarget("bazar")}
                className={cn(
                  "rounded-lg px-2 py-1 text-[11px] font-medium transition-colors",
                  searchTarget === "bazar"
                    ? "bg-amber-500/20 text-amber-300"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Bazar
              </button>
            </div>
          </form>

          {/* Painel do Jogador Logado / Botões de Acesso */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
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
                      className="gap-1 border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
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
                        className="h-10 gap-2.5 rounded-full border border-border/80 bg-background/60 pl-1.5 pr-3 hover:bg-muted"
                      />
                    }
                  >
                    <PlayerAvatar
                      name={displayName}
                      avatarUrl={profile?.avatar_url}
                      avatarPreset={profile?.avatar_preset}
                      size="sm"
                    />
                    <div className="hidden flex-col items-start text-left leading-tight sm:flex">
                      <span className="max-w-32 truncate text-xs font-semibold text-foreground">
                        {displayName}
                      </span>
                      <span className="max-w-32 truncate text-[10px] text-muted-foreground">
                        @{profile?.username ?? "jogador"} •{" "}
                        {profile?.neighborhood ?? "Manaus"}
                      </span>
                    </div>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="flex flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {displayName}
                        </span>
                        <span className="truncate text-xs font-normal text-muted-foreground">
                          @{profile?.username ?? "jogador"} •{" "}
                          {profile?.neighborhood ?? "Manaus"}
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
                      Meu Perfil e Ludoteca
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      render={
                        <Link href="/mensagens" className="cursor-pointer" />
                      }
                    >
                      <MessageSquare className="size-4" />
                      Mensagens do Bazar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      render={
                        <Link href="/mesas/nova" className="cursor-pointer" />
                      }
                    >
                      <MapPin className="size-4" />
                      Criar Nova Mesa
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
        <div className="hidden border-t border-border/70 bg-background/60 md:block">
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
                        ? "bg-primary/15 text-primary shadow-2xs"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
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
                      ? "bg-primary/15 text-primary shadow-2xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <User className="size-4" />
                  Meu Perfil
                </Link>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1 text-amber-300/90">
                <MapPin className="size-3.5" />
                Manaus / AM
              </span>
            </div>
          </nav>
        </div>
      </header>

      {/* Conteúdo Principal com transição suave por rota */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10 lg:px-8">
        <div key={pathname} className="animate-page-enter">
          {children}
        </div>
      </main>

      {/* Footer Desktop */}
      <footer className="hidden border-t border-border bg-card/70 py-5 text-xs text-muted-foreground md:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <p>
            BG Manaus — Portal da Comunidade de Board Games de Manaus/AM •
            Parceria LABG (Liga Amazonense de Board Game).
          </p>
          <p>
            Mesas presenciais • Bazar Manauara • Ranking LABG • Luderias & Lojas
          </p>
        </div>
      </footer>

      {/* Bottom Navigation Mobile */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border bg-card/95 py-1.5 backdrop-blur-md md:hidden"
      >
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
            isActivePath("/") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Home className="size-4" />
          <span>Início</span>
        </Link>
        <Link
          href="/mesas"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
            isActivePath("/mesas") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Users className="size-4" />
          <span>Mesas</span>
        </Link>
        <Link
          href="/bazar"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
            isActivePath("/bazar") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <ShoppingBag className="size-4" />
          <span>Bazar</span>
        </Link>
        <Link
          href="/ranking"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
            isActivePath("/ranking") ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Trophy className="size-4" />
          <span>LABG</span>
        </Link>
        <Link
          href="/lugares"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
            isActivePath("/lugares") || isActivePath("/eventos")
              ? "text-primary"
              : "text-muted-foreground"
          )}
        >
          <Store className="size-4" />
          <span>Lugares</span>
        </Link>
        <Link
          href={isAuthenticated ? "/meu-perfil" : "/login"}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
            isActivePath("/meu-perfil") || isActivePath("/login")
              ? "text-primary"
              : "text-muted-foreground"
          )}
        >
          <User className="size-4" />
          <span>{isAuthenticated ? "Perfil" : "Entrar"}</span>
        </Link>
      </nav>
    </div>
  );
}
