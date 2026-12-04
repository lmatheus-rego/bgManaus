export interface AvatarPreset {
  id: string;
  label: string;
  subtitle: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  symbol: string;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  {
    id: "onca-estrategista",
    label: "Onça Estrategista",
    subtitle: "Fauna Amazônica",
    bgStart: "#0f3d2b",
    bgEnd: "#1b5e3c",
    accent: "#f59e0b",
    symbol: "🐆",
  },
  {
    id: "arara-meeple",
    label: "Arara Meeple",
    subtitle: "Cores da Floresta",
    bgStart: "#0c2d48",
    bgEnd: "#145374",
    accent: "#fbbf24",
    symbol: "🦜",
  },
  {
    id: "boto-d20",
    label: "Boto do Rio Negro",
    subtitle: "Lenda Amazônica",
    bgStart: "#3b1742",
    bgEnd: "#6d285f",
    accent: "#f9a8d4",
    symbol: "🐬",
  },
  {
    id: "vitoria-regia",
    label: "Vitória-Régia",
    subtitle: "Tabuleiro Fluvial",
    bgStart: "#093a2f",
    bgEnd: "#0d9488",
    accent: "#a7f3d0",
    symbol: "🪷",
  },
  {
    id: "tucano-tatico",
    label: "Tucano Tático",
    subtitle: "Eurogamer",
    bgStart: "#1f2421",
    bgEnd: "#38423b",
    accent: "#fb923c",
    symbol: "🦤",
  },
  {
    id: "teatro-amazonas",
    label: "Cúpula Dourada",
    subtitle: "Manaus Clássica",
    bgStart: "#3d2608",
    bgEnd: "#78490c",
    accent: "#fde047",
    symbol: "🏛️",
  },
  {
    id: "encontro-aguas",
    label: "Encontro das Águas",
    subtitle: "Negro & Solimões",
    bgStart: "#0f172a",
    bgEnd: "#854d0e",
    accent: "#38bdf8",
    symbol: "🌊",
  },
  {
    id: "dado-esmeralda",
    label: "Dado Esmeralda",
    subtitle: "Rolagem Crítica",
    bgStart: "#052e16",
    bgEnd: "#15803d",
    accent: "#86efac",
    symbol: "🎲",
  },
  {
    id: "coroa-labg",
    label: "Coroa LABG",
    subtitle: "Campeão da Liga",
    bgStart: "#2c1d05",
    bgEnd: "#92400e",
    accent: "#facc15",
    symbol: "👑",
  },
  {
    id: "meeple-tribal",
    label: "Meeple Marajoara",
    subtitle: "Tradição & Jogo",
    bgStart: "#2f1512",
    bgEnd: "#7c2d12",
    accent: "#fdba74",
    symbol: "♟️",
  },
  {
    id: "coruja-noturna",
    label: "Coruja da Madrugada",
    subtitle: "Sessões Longas",
    bgStart: "#1e1b4b",
    bgEnd: "#312e81",
    accent: "#c4b5fd",
    symbol: "🦉",
  },
  {
    id: "bussola-manaus",
    label: "Bússola Cabocla",
    subtitle: "Explorador de Mesas",
    bgStart: "#11332b",
    bgEnd: "#065f46",
    accent: "#f59e0b",
    symbol: "🧭",
  },
] as const;

export function findAvatarPreset(
  presetId: string | null | undefined
): AvatarPreset | null {
  if (!presetId) return null;
  return AVATAR_PRESETS.find((p) => p.id === presetId) ?? null;
}

export function getPresetAvatarDataUrl(
  presetId: string | null | undefined
): string | null {
  const preset = findAvatarPreset(presetId);
  if (!preset) return null;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${preset.bgStart}"/>
      <stop offset="100%" stop-color="${preset.bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="64" fill="url(#g)"/>
  <circle cx="64" cy="64" r="56" fill="none" stroke="${preset.accent}" stroke-width="2.5" stroke-opacity="0.45" stroke-dasharray="6 4"/>
  <path d="M22 64 L32 54 L42 64 L32 74 Z M86 64 L96 54 L106 64 L96 74 Z" fill="${preset.accent}" fill-opacity="0.22"/>
  <text x="64" y="76" font-size="52" text-anchor="middle" dominant-baseline="middle">${preset.symbol}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function resolveAvatarSrc(
  avatarUrl: string | null | undefined,
  avatarPreset: string | null | undefined
): string | undefined {
  if (avatarUrl && avatarUrl.trim().length > 0) {
    return avatarUrl.trim();
  }
  const presetUrl = getPresetAvatarDataUrl(avatarPreset);
  return presetUrl ?? undefined;
}
