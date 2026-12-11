"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Pause, Play, Timer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  computeElapsedSeconds,
  formatDurationHMS,
  readActiveTimer,
  saveActiveTimer,
  TIMER_STORAGE_EVENT,
  type ActivePlayTimerState,
} from "@/lib/utils/play-timer-storage";

export function FloatingTimerBar() {
  const pathname = usePathname();
  const [timer, setTimer] = useState<ActivePlayTimerState | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const sync = () => {
      const current = readActiveTimer();
      setTimer(current);
      setElapsed(computeElapsedSeconds(current));
    };

    sync();

    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key.includes("active_play_timer")) {
        sync();
      }
    };

    window.addEventListener(TIMER_STORAGE_EVENT, sync);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(TIMER_STORAGE_EVENT, sync);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!timer || !timer.isRunning) return;
    const interval = setInterval(() => {
      setElapsed(computeElapsedSeconds(timer));
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  if (!timer || pathname === "/partidas") {
    return null;
  }

  function handleTogglePause() {
    if (!timer) return;
    const now = Date.now();
    if (timer.isRunning) {
      const currentElapsed = computeElapsedSeconds(timer, now);
      const next: ActivePlayTimerState = {
        ...timer,
        isRunning: false,
        startedAtMs: null,
        accumulatedSeconds: currentElapsed,
      };
      saveActiveTimer(next);
      setTimer(next);
      setElapsed(currentElapsed);
    } else {
      const next: ActivePlayTimerState = {
        ...timer,
        isRunning: true,
        startedAtMs: now,
        firstStartedAtIso: timer.firstStartedAtIso ?? new Date(now).toISOString(),
      };
      saveActiveTimer(next);
      setTimer(next);
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-3 bottom-20 left-3 z-50 flex items-center gap-3 rounded-2xl border border-primary/40 bg-card/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md sm:left-auto sm:max-w-sm md:right-4 md:bottom-4"
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            timer.isRunning
              ? "animate-pulse bg-emerald-500"
              : "bg-amber-500"
          )}
        />
        <Timer className="size-4 shrink-0 text-primary" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-foreground">
          {timer.gameTitle}
        </p>
        <p className="font-mono text-sm font-extrabold tabular-nums text-primary">
          {formatDurationHMS(elapsed)}{" "}
          <span className="font-sans text-[10px] font-medium text-muted-foreground">
            {timer.isRunning ? "• jogando" : "• pausado"}
          </span>
        </p>
      </div>

      <button
        type="button"
        onClick={handleTogglePause}
        aria-label={timer.isRunning ? "Pausar cronômetro" : "Retomar cronômetro"}
        className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground transition-colors hover:bg-muted/70"
      >
        {timer.isRunning ? (
          <Pause className="size-3.5" />
        ) : (
          <Play className="size-3.5" />
        )}
      </button>

      <Link
        href="/partidas"
        className={cn(
          buttonVariants({ size: "xs" }),
          "shrink-0 font-semibold"
        )}
      >
        Abrir
      </Link>
    </div>
  );
}
