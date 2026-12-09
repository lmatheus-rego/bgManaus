export interface ActiveTimerPlayer {
  id: string;
  userId: string | null;
  name: string;
  score: string;
  isWinner: boolean;
  isNewPlayer: boolean;
}

export interface ActivePlayTimerState {
  gameId: string;
  gameTitle: string;
  gameCoverUrl: string | null;
  tableId: string | null;
  neighborhood: string;
  locationName: string;
  isRunning: boolean;
  startedAtMs: number | null;
  firstStartedAtIso: string | null;
  accumulatedSeconds: number;
  isCooperative: boolean;
  coopWon: boolean;
  players: ActiveTimerPlayer[];
}

export const PLAY_TIMER_STORAGE_KEY = "mesa_aberta_active_play_timer_v1";
export const TIMER_STORAGE_EVENT = "mesa-aberta-timer-change";

export function readActiveTimer(): ActivePlayTimerState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PLAY_TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActivePlayTimerState>;
    if (!parsed || typeof parsed.gameId !== "string" || !parsed.gameTitle) {
      return null;
    }
    return {
      gameId: parsed.gameId,
      gameTitle: parsed.gameTitle,
      gameCoverUrl: parsed.gameCoverUrl ?? null,
      tableId: parsed.tableId ?? null,
      neighborhood: parsed.neighborhood ?? "",
      locationName: parsed.locationName ?? "",
      isRunning: Boolean(parsed.isRunning),
      startedAtMs:
        typeof parsed.startedAtMs === "number" ? parsed.startedAtMs : null,
      firstStartedAtIso: parsed.firstStartedAtIso ?? null,
      accumulatedSeconds:
        typeof parsed.accumulatedSeconds === "number" &&
        parsed.accumulatedSeconds >= 0
          ? parsed.accumulatedSeconds
          : 0,
      isCooperative: Boolean(parsed.isCooperative),
      coopWon: parsed.coopWon !== undefined ? Boolean(parsed.coopWon) : true,
      players: Array.isArray(parsed.players) ? parsed.players : [],
    };
  } catch {
    return null;
  }
}

export function saveActiveTimer(state: ActivePlayTimerState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PLAY_TIMER_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(TIMER_STORAGE_EVENT));
  } catch {
    // Falha silenciosa se localStorage estiver bloqueado
  }
}

export function clearActiveTimer(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PLAY_TIMER_STORAGE_KEY);
    window.dispatchEvent(new Event(TIMER_STORAGE_EVENT));
  } catch {
    // Falha silenciosa
  }
}

export function computeElapsedSeconds(
  state: ActivePlayTimerState | null,
  nowMs = Date.now()
): number {
  if (!state) return 0;
  const liveSegment =
    state.isRunning && state.startedAtMs !== null
      ? Math.max(0, Math.floor((nowMs - state.startedAtMs) / 1000))
      : 0;
  return Math.max(0, state.accumulatedSeconds + liveSegment);
}

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, "0"))
    .join(":");
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}min`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  if (minutes > 0) {
    return `${minutes} min`;
  }
  return `${safe}s`;
}
