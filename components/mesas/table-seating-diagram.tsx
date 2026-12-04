import { Crown, Dice5 } from "lucide-react";
import { TABLE_STATUS_LABELS } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { TableStatus } from "@/types/database";

export interface SeatingPlayer {
  name: string;
  username?: string | null;
}

interface TableSeatingDiagramProps {
  maxPlayers: number;
  status: TableStatus;
  hostName: string;
  approvedPlayers?: SeatingPlayer[];
  approvedCount?: number;
  pendingCount?: number;
  gameCoverUrl?: string | null;
  gameTitle?: string | null;
  compact?: boolean;
  className?: string;
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "BG"
  );
}

export function TableSeatingDiagram({
  maxPlayers,
  status,
  hostName,
  approvedPlayers = [],
  approvedCount,
  pendingCount = 0,
  gameCoverUrl,
  gameTitle,
  compact = false,
  className,
}: TableSeatingDiagramProps) {
  const totalSeats = Math.max(2, Math.min(maxPlayers, 14));
  const effectiveApprovedCount = Math.max(
    approvedPlayers.length,
    approvedCount ?? 0
  );

  type SeatKind = "host" | "approved" | "pending" | "empty";

  const seats: Array<{ kind: SeatKind; label: string; title: string }> = [
    {
      kind: "host",
      label: getInitials(hostName),
      title: `Anfitrião: ${hostName}`,
    },
  ];

  const remainingAfterHost = Math.max(0, totalSeats - 1);
  const clampedApproved = Math.min(effectiveApprovedCount, remainingAfterHost);
  for (let i = 0; i < clampedApproved; i++) {
    const player = approvedPlayers[i];
    const pName = player?.name || `Jogador ${i + 1}`;
    seats.push({
      kind: "approved",
      label: getInitials(pName),
      title: `Confirmado: ${pName}`,
    });
  }

  const remainingAfterApproved = Math.max(0, totalSeats - seats.length);
  const clampedPending =
    status === "open" ? Math.min(pendingCount, remainingAfterApproved) : 0;
  for (let i = 0; i < clampedPending; i++) {
    seats.push({
      kind: "pending",
      label: "?",
      title: "Solicitação aguardando aprovação",
    });
  }

  while (seats.length < totalSeats) {
    seats.push({
      kind: "empty",
      label: status === "open" ? "+" : "—",
      title:
        status === "open"
          ? "Assento disponível"
          : "Mesa encerrada / indisponível",
    });
  }

  const sizePx = compact ? 168 : 268;
  const center = sizePx / 2;
  const seatRadius = compact ? 58 : 96;
  const tableWidth = compact ? 74 : 122;
  const tableHeight = compact ? 54 : 88;
  const extraSeats = Math.max(0, maxPlayers - totalSeats);
  const occupiedCount = 1 + clampedApproved;
  const freeSeats = Math.max(0, maxPlayers - occupiedCount);

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border border-border/80 bg-background/60 p-3",
        className
      )}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: sizePx, height: sizePx }}
        aria-label={`Desenho da mesa com ${occupiedCount} de ${maxPlayers} assentos ocupados`}
      >
        {/* Tampo da mesa */}
        <div
          style={{ width: tableWidth, height: tableHeight }}
          className={cn(
            "relative flex flex-col items-center justify-center rounded-2xl border-2 px-2 text-center shadow-inner transition-colors",
            status === "open"
              ? "border-emerald-500/50 bg-gradient-to-br from-emerald-950 via-[#152822] to-amber-950/60"
              : status === "full"
                ? "border-amber-500/50 bg-gradient-to-br from-amber-950/70 to-stone-900"
                : status === "cancelled"
                  ? "border-destructive/40 bg-destructive/10 opacity-75"
                  : "border-border bg-muted/60"
          )}
        >
          {gameCoverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={gameCoverUrl}
              alt={gameTitle || "Jogo da mesa"}
              className={cn(
                "rounded-md border border-white/15 bg-black/25 object-contain p-0.5 shadow-sm",
                compact ? "size-7" : "size-11"
              )}
            />
          ) : (
            <Dice5
              className={cn(
                "text-amber-300/90",
                compact ? "size-5" : "size-7"
              )}
            />
          )}
          {!compact && (
            <span className="mt-1 line-clamp-1 max-w-full text-[10px] font-semibold text-white/90">
              {gameTitle || TABLE_STATUS_LABELS[status]}
            </span>
          )}
        </div>

        {/* Assentos ao redor da mesa */}
        {seats.map((seat, idx) => {
          const angle = (idx / seats.length) * Math.PI * 2 - Math.PI / 2;
          const x = center + Math.cos(angle) * seatRadius;
          const y = center + Math.sin(angle) * seatRadius;
          const seatSize = compact ? 26 : 36;

          return (
            <div
              key={`${seat.kind}-${idx}`}
              title={seat.title}
              style={{
                width: seatSize,
                height: seatSize,
                left: x - seatSize / 2,
                top: y - seatSize / 2,
              }}
              className={cn(
                "absolute flex items-center justify-center rounded-full border text-[10px] font-bold shadow-sm transition-transform",
                seat.kind === "host" &&
                  "border-amber-500 bg-amber-500/20 text-amber-800 ring-2 ring-amber-500/20 dark:border-amber-400 dark:bg-amber-500/25 dark:text-amber-200",
                seat.kind === "approved" &&
                  "border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-200",
                seat.kind === "pending" &&
                  "border-dashed border-amber-500/70 bg-amber-500/15 text-amber-800 dark:border-amber-400/70 dark:bg-amber-500/10 dark:text-amber-300",
                seat.kind === "empty" &&
                  (status === "open"
                    ? "border-dashed border-emerald-600/50 bg-card text-emerald-700 dark:border-emerald-500/50 dark:text-emerald-400"
                    : "border-border bg-muted/40 text-muted-foreground")
              )}
            >
              {seat.kind === "host" ? (
                <Crown className={compact ? "size-3" : "size-4"} />
              ) : (
                <span>{seat.label}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Legenda e Resumo */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
          <span className="size-2 rounded-full bg-amber-500 dark:bg-amber-400" />
          Anfitrião
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
          <span className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          Ocupados ({occupiedCount})
        </span>
        {status === "open" && (
          <span className="inline-flex items-center gap-1 text-foreground">
            <span className="size-2 rounded-full border border-dashed border-emerald-600 dark:border-emerald-400" />
            Livres ({freeSeats})
          </span>
        )}
        {pendingCount > 0 && status === "open" && (
          <span className="inline-flex items-center gap-1 text-amber-700/90 dark:text-amber-200/80">
            <span className="size-2 rounded-full border border-dashed border-amber-500 dark:border-amber-400" />
            Pendentes ({pendingCount})
          </span>
        )}
        {extraSeats > 0 && (
          <span className="text-[10px] text-muted-foreground">
            +{extraSeats} assentos extras
          </span>
        )}
      </div>
    </div>
  );
}
