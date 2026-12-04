"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Dice5,
  Home,
  LogOut,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { signOutAction } from "@/actions/auth";

interface AppShellProps {
  profile: Profile | null;
  isAuthenticated: boolean;
  children: React.ReactNode;
}

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Início", icon: Home },
  { href: "/mesas", label: "Mesas", icon: Users },
  { href: "/bazar", label: "Bazar", icon: ShoppingBag },
  { href: "/ranking", label: "Ranking", icon: Trophy },
  { href: "/eventos", label: "Eventos", icon: CalendarDays },
] as const;

export function AppShell({
  profile,
  isAuthenticated,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const isStaff =
    profile?.role === "admin" || profile?.role === "organizer";

  const displayName =
    profile?.full_name || profile?.username || "Jogador(a)";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  function isActivePath(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Topbar Desktop e Mobile Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-foreground transition-opacity hover:opacity-90"
          >
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <Dice5 className="size-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight">
                BG Manaus
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                Board Games • AM
              </span>
            </div>
          </Link>

          {/* Navegação Desktop */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-1 md:flex"
          >
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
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
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActivePath("/meu-perfil")
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <User className="size-4" />
                Meu Perfil
              </Link>
            )}
          </nav>

          {/* Ações à Direita */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  href="/mensagens"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "hidden sm:inline-flex",
                    isActivePath("/mensagens") && "bg-primary/10 text-primary"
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
                      className="gap-1 border-amber-500/40 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    >
                      <ShieldCheck className="size-3.5" />
                      Admin
                    </Badge>
                  </Link>
                )}

                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        className="h-9 gap-2 rounded-full pl-1.5 pr-2.5"
                      />
                    }
                  >
                    <Avatar size="sm">
                      <AvatarImage
                        src={profile?.avatar_url ?? undefined}
                        alt={displayName}
                      />
                      <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                        {initials || "BG"}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-28 truncate text-sm font-medium sm:inline">
                      {displayName}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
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
                      render={<Link href="/meu-perfil" className="cursor-pointer" />}
                    >
                      <User className="size-4" />
                      Meu Perfil e Ludoteca
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      render={<Link href="/mensagens" className="cursor-pointer" />}
                    >
                      <MessageSquare className="size-4" />
                      Mensagens do Bazar
                    </DropdownMenuItem>
                    {isStaff && (
                      <DropdownMenuItem
                        render={
                          <Link
                            href="/admin/competicoes"
                            className="cursor-pointer"
                          />
                        }
                      >
                        <ShieldCheck className="size-4" />
                        Painel de Competições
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
      </header>

      {/* Conteúdo Principal */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10 lg:px-8">
        {children}
      </main>

      {/* Footer discreto Desktop */}
      <footer className="hidden border-t border-border bg-card/60 py-5 text-xs text-muted-foreground md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <p>
            BG Manaus — Ponto de encontro dos jogadores de tabuleiro de Manaus/AM.
          </p>
          <p>Mesas presenciais • Bazar manauara • Ranking oficial</p>
        </div>
      </footer>

      {/* Bottom Navigation Mobile */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border bg-card/95 py-1.5 backdrop-blur-sm md:hidden"
      >
        {DESKTOP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="size-4" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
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
          <span className="truncate">
            {isAuthenticated ? "Perfil" : "Entrar"}
          </span>
        </Link>
      </nav>
    </div>
  );
}
