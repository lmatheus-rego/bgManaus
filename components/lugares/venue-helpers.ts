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
    shortLabel: "Luderia / Jogar",
    label: "Espaço para Jogar / Luderia",
    className: "border-primary/35 bg-primary/10 text-primary",
  },
  cardgame: {
    shortLabel: "Card Games",
    label: "Card Games / TCG",
    className:
      "border-blue-600/35 bg-blue-600/10 text-blue-800 dark:text-blue-200",
  },
  rpg: {
    shortLabel: "RPG",
    label: "Mesas de RPG",
    className:
      "border-violet-500/35 bg-violet-500/15 text-violet-700 dark:text-violet-300",
  },
};

export function isVenueService(value: string): value is VenueService {
  return (
    value === "venda" ||
    value === "aluguel" ||
    value === "jogatina" ||
    value === "rpg" ||
    value === "cardgame"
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
