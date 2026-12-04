import type { VenueService } from "@/types/database";

export const VENUE_SERVICE_BADGES: Record<
  VenueService,
  { shortLabel: string; label: string; className: string }
> = {
  venda: {
    shortLabel: "Venda",
    label: "Venda de Jogos",
    className: "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  aluguel: {
    shortLabel: "Aluguel",
    label: "Aluguel de Jogos",
    className: "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300",
  },
  jogatina: {
    shortLabel: "Espaço para Jogar",
    label: "Espaço para Jogar / Luderia",
    className: "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  rpg: {
    shortLabel: "RPG",
    label: "Mesas de RPG",
    className: "border-violet-500/35 bg-violet-500/15 text-violet-300",
  },
};

export function isVenueService(value: string): value is VenueService {
  return (
    value === "venda" ||
    value === "aluguel" ||
    value === "jogatina" ||
    value === "rpg"
  );
}

export function buildWhatsappHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  const withCountry =
    digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}`;
}
