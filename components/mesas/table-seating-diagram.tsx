import { Crown, Dice5, Plus, Sparkles, Swords } from "lucide-react";
import {
  TABLE_CATEGORY_LABELS,
  TABLE_STATUS_LABELS,
} from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";
import type { TableCategory, TableStatus } from "@/types/database";

export interface SeatingPlayer {
  name: string;
  username?: string | null;
}

export interface TableSeatingDiagramProps {
  maxPlayers: number;
  status: TableStatus;
  hostName: string;
  approvedPlayers?: SeatingPlayer[];
  approvedCount?: number;
  pendingCount?: number;
  gameCoverUrl?: string | null;
  gameTitle?: string | null;
  category?: TableCategory;
  extraGamesCount?: number;
  isDecideOnSpot?: boolean;
  compact?: boolean;
  className?: string;
}

type SeatKind = "host" | "approved" | "pending" | "empty";
type SeatSide = "top" | "bottom" | "left" | "right";

interface SeatNode {
  kind: SeatKind;
  label: string;
  title: string;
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

function distributeSeats(seats: SeatNode[]): {
  top: SeatNode[];
  bottom: SeatNode[];
  left: SeatNode[];
  right: SeatNode[];
} {
  const count = seats.length;
  if (count <= 2) {
    return {
      left: seats[0] ? [seats[0]] : [],
      right: seats[1] ? [seats[1]] : [],
      top: [],
      bottom: [],
    };
  }
  if (count === 3) {
    return {
      top: [seats[0]],
      bottom: [seats[1], seats[2]],
      left: [],
      right: [],
    };
  }
  if (count === 4) {
    return {
      top: [seats[0], seats[1]],
      bottom: [seats[2], seats[3]],
      left: [],
      right: [],
    };
  }
  if (count === 5) {
    return {
      left: [seats[0]],
      top: [seats[1], seats[2]],
      bottom: [seats[3], seats[4]],
      right: [],
    };
  }

  const left = [seats[0]];
  const right = [seats[1]];
  const middle = seats.slice(2);
  const topCount = Math.ceil(middle.length / 2);

  return {
    left,
    right,
    top: middle.slice(0, topCount),
    bottom: middle.slice(topCount),
  };
}

function ChairSeat({
  seat,
  side,
  status,
  compact,
}: {
  seat: SeatNode;
  side: SeatSide;
  status: TableStatus;
  compact: boolean;
}) {
  const isOpenEmpty = seat.kind === "empty" && status === "open";

  const seatColor =
    seat.kind === "host"
      ? "border-primary bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/25"
      : seat.kind === "approved"
        ? "border-blue-800 bg-blue-800 text-white shadow-sm dark:border-blue-500 dark:bg-blue-600"
        : seat.kind === "pending"
          ? "border-dashed border-amber-500 bg-amber-500/15 text-amber-800 dark:border-amber-400 dark:text-amber-200"
          : isOpenEmpty
            ? "border-dashed border-emerald-600/75 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/75 dark:text-emerald-300"
            : "border-border bg-muted/50 text-muted-foreground";

  const backrestColor =
    seat.kind === "host"
      ? "bg-primary/80"
      : seat.kind === "approved"
        ? "bg-blue-800/75 dark:bg-blue-500/80"
        : seat.kind === "pending"
          ? "bg-amber-500/60"
          : isOpenEmpty
            ? "bg-emerald-600/45 dark:bg-emerald-400/50"
            : "bg-border";

  const isVerticalAxis = side === "top" || side === "bottom";

  return (
    <div
      title={seat.title}
      className={cn(
        "flex items-center justify-center gap-0.5",
        side === "top" && "flex-col",
        side === "bottom" && "flex-col-reverse",
        side === "left" && "flex-row",
        side === "right" && "flex-row-reverse"
      )}
    >
      {/* Encosto da cadeira voltado para fora da mesa */}
      <span
        aria-hidden="true"
        className={cn(
          "rounded-full transition-colors",
          backrestColor,
          isVerticalAxis
            ? compact
              ? "h-1 w-4"
              : "h-1.5 w-5"
            : compact
              ? "h-4 w-1"
              : "h-5 w-1.5"
        )}
      />

      {/* Assento */}
      <div
        className={cn(
          "flex items-center justify-center rounded-full border font-bold transition-transform",
          compact ? "size-7 text-[10px]" : "size-9 text-xs",
          seatColor
        )}
      >
        {seat.kind === "host" ? (
          <Crown className={compact ? "size-3.5" : "size-4"} />
        ) : isOpenEmpty ? (
          <Plus className={compact ? "size-3.5" : "size-4"} />
        ) : (
          <span>{seat.label}</span>
        )}
      </div>
    </div>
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
  category = "boardgame",
  extraGamesCount = 0,
  isDecideOnSpot = false,
  compact = false,
  className,
}: TableSeatingDiagramProps) {
  const totalSeats = Math.max(2, Math.min(maxPlayers, 12));
  const effectiveApprovedCount = Math.max(
    approvedPlayers.length,
    approvedCount ?? 0
  );

  const seats: SeatNode[] = [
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
          ? "Vaga aberta — clique para ver a mesa"
          : "Mesa encerrada / indisponível",
    });
  }

  const { top, bottom, left, right } = distributeSeats(seats);
  const extraSeats = Math.max(0, maxPlayers - totalSeats);
  const occupiedCount = 1 + clampedApproved;
  const freeSeats = Math.max(0, maxPlayers - occupiedCount);

  const showDecideOnSpot =
    isDecideOnSpot || (!gameCoverUrl && !gameTitle?.trim());
  const isRpg = category === "rpg" || category === "both";
  const CategoryIcon = category === "rpg" ? Swords : Dice5;

  const feltGradient =
    status === "cancelled" || status === "finished"
      ? "from-slate-700 via-slate-800 to-slate-900 opacity-85"
      : isRpg
        ? "from-[#6b1022] via-[#8f162c] to-[#450b17]"
        : "from-[#122342] via-[#1b345e] to-[#0d1930]";

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2.5 rounded-xl border border-border/80 bg-muted/25",
        compact ? "p-2.5" : "p-3.5 sm:p-4",
        className
      )}
    >
      {/* Vista de cima: cadeiras ao redor da mesa */}
      <div
        className="flex w-full flex-col items-center gap-1.5"
        aria-label={`Ilustração da mesa com ${occupiedCount} de ${maxPlayers} lugares ocupados`}
      >
        {/* Cadeiras de cima */}
        {top.length > 0 && (
          <div className="flex flex-wrap items-end justify-center gap-2.5 sm:gap-3.5">
            {top.map((seat, idx) => (
              <ChairSeat
                key={`top-${seat.kind}-${idx}`}
                seat={seat}
                side="top"
                status={status}
                compact={compact}
              />
            ))}
          </div>
        )}

        {/* Linha do meio: cabeceira esquerda + tampo da mesa + cabeceira direita */}
        <div className="flex w-full items-center justify-center gap-1.5 sm:gap-2">
          {left.length > 0 && (
            <div className="flex shrink-0 flex-col items-center justify-center gap-2">
              {left.map((seat, idx) => (
                <ChairSeat
                  key={`left-${seat.kind}-${idx}`}
                  seat={seat}
                  side="left"
                  status={status}
                  compact={compact}
                />
              ))}
            </div>
          )}

          {/* Tampo da mesa (borda madeira + feltro / playmat) */}
          <div className="w-full max-w-[340px] flex-1 rounded-2xl bg-gradient-to-b from-[#784d28] via-[#59361a] to-[#3c230f] p-[3px] shadow-md">
            <div
              className={cn(
                "relative overflow-hidden rounded-[13px] border border-white/15 bg-gradient-to-br ring-1 ring-inset ring-white/10",
                feltGradient,
                compact ? "px-3 py-2.5" : "px-4 py-4"
              )}
            >
              <div
                aria-hidden="true"
                className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-45"
              />

              <div className="relative z-10">
                {showDecideOnSpot ? (
                  <div className="flex items-center justify-center gap-2.5 rounded-lg border border-dashed border-white/35 bg-white/10 px-3 py-2 text-left backdrop-blur-[1px]">
                    <div
                      className={cn(
                        "flex shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-amber-200 shadow-xs",
                        compact ? "size-10" : "size-12"
                      )}
                    >
                      <Sparkles className={compact ? "size-5" : "size-6"} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-blue-100/90 uppercase">
                        <CategoryIcon className="size-3" />
                        {TABLE_CATEGORY_LABELS[category]}
                      </span>
                      <p
                        className={cn(
                          "font-extrabold leading-tight text-white",
                          compact ? "text-xs sm:text-sm" : "text-sm sm:text-base"
                        )}
                      >
                        {category === "rpg"
                          ? "RPG a Decidir na Hora"
                          : "Jogo a Decidir na Hora"}
                      </p>
                      <p className="truncate text-[10px] text-white/75">
                        Grupo escolhe junto na mesa
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div
                      className={cn(
                        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/95 p-1 shadow-lg ring-1 ring-white/40",
                        compact ? "size-13 sm:size-14" : "size-18 sm:size-20"
                      )}
                    >
                      {gameCoverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={gameCoverUrl}
                          alt={gameTitle || "Jogo da mesa"}
                          className="size-full object-contain"
                        />
                      ) : (
                        <CategoryIcon
                          className={cn(
                            "text-primary",
                            compact ? "size-6" : "size-8"
                          )}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1 text-left">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-blue-100 uppercase">
                        <CategoryIcon className="size-2.5" />
                        {TABLE_CATEGORY_LABELS[category]}
                      </span>
                      <p
                        className={cn(
                          "line-clamp-2 font-extrabold leading-tight text-white drop-shadow-xs",
                          compact ? "text-xs sm:text-sm" : "text-sm sm:text-base"
                        )}
                      >
                        {gameTitle || TABLE_STATUS_LABELS[status]}
                      </p>
                      {extraGamesCount > 0 && (
                        <span className="inline-block rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white/90">
                          +{extraGamesCount}{" "}
                          {extraGamesCount === 1
                            ? "opção na mesa"
                            : "opções na mesa"}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {right.length > 0 && (
            <div className="flex shrink-0 flex-col items-center justify-center gap-2">
              {right.map((seat, idx) => (
                <ChairSeat
                  key={`right-${seat.kind}-${idx}`}
                  seat={seat}
                  side="right"
                  status={status}
                  compact={compact}
                />
              ))}
            </div>
          )}
        </div>

        {/* Cadeiras de baixo */}
        {bottom.length > 0 && (
          <div className="flex flex-wrap items-start justify-center gap-2.5 sm:gap-3.5">
            {bottom.map((seat, idx) => (
              <ChairSeat
                key={`bottom-${seat.kind}-${idx}`}
                seat={seat}
                side="bottom"
                status={status}
                compact={compact}
              />
            ))}
          </div>
        )}
      </div>

      {/* Resumo intuitivo de vagas e legenda */}
      <div className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/70 pt-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium text-primary">
            <span className="size-2 rounded-full bg-primary" />
            Anfitrião
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-blue-800 dark:text-blue-300">
            <span className="size-2 rounded-full bg-blue-700 dark:bg-blue-500" />
            Confirmados ({occupiedCount})
          </span>
          {pendingCount > 0 && status === "open" && (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
              <span className="size-2 rounded-full border border-dashed border-amber-500" />
              Pendentes ({pendingCount})
            </span>
          )}
          {extraSeats > 0 && (
            <span className="text-[10px] text-muted-foreground">
              +{extraSeats} lugares
            </span>
          )}
        </div>

        {status === "open" ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
              freeSeats > 0
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
            )}
          >
            {freeSeats > 0
              ? `${freeSeats} ${freeSeats === 1 ? "vaga livre" : "vagas livres"}`
              : "Mesa cheia"}
          </span>
        ) : (
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {TABLE_STATUS_LABELS[status]}
          </span>
        )}
      </div>
    </div>
  );
}
