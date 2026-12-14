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
  const clean = name.replace(/^@/, "").trim();
  return (
    clean
      .split(/[\s._-]+/)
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
      left: [],
      right: [],
      bottom: [seats[1], seats[2]],
    };
  }
  if (count === 4) {
    // Mesa quadrada: 1 em cada lado (Norte, Leste, Sul, Oeste)
    return {
      top: [seats[0]],
      right: [seats[1]],
      bottom: [seats[2]],
      left: [seats[3]],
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

function getTableDimensionClasses(totalSeats: number, compact: boolean): {
  isSquare: boolean;
  sizeClass: string;
} {
  if (totalSeats <= 4) {
    return {
      isSquare: true,
      sizeClass: compact
        ? "w-[152px] min-h-[144px]"
        : "w-[216px] min-h-[196px]",
    };
  }
  if (totalSeats <= 6) {
    return {
      isSquare: false,
      sizeClass: compact
        ? "w-[208px] min-h-[114px]"
        : "w-[272px] min-h-[142px]",
    };
  }
  if (totalSeats <= 8) {
    return {
      isSquare: false,
      sizeClass: compact
        ? "w-[248px] min-h-[120px]"
        : "w-[320px] min-h-[148px]",
    };
  }
  return {
    isSquare: false,
    sizeClass: compact
      ? "w-[280px] max-w-full min-h-[124px]"
      : "w-[368px] max-w-full min-h-[154px]",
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
  const { isSquare, sizeClass } = getTableDimensionClasses(totalSeats, compact);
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
      {/* Mesa escalável centralizada com cadeiras ao redor */}
      <div
        className="mx-auto flex w-fit max-w-full flex-col items-center gap-1.5"
        aria-label={`Ilustração da mesa para ${maxPlayers} jogadores com ${occupiedCount} lugares ocupados`}
      >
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

        <div className="flex max-w-full items-center justify-center gap-1.5 sm:gap-2">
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

          {/* Tampo da mesa com dimensão proporcional à quantidade de vagas */}
          <div
            className={cn(
              "rounded-2xl bg-gradient-to-b from-[#784d28] via-[#59361a] to-[#3c230f] p-[3px] shadow-md transition-all",
              sizeClass
            )}
          >
            <div
              className={cn(
                "relative flex h-full w-full items-center justify-center overflow-hidden rounded-[13px] border border-white/15 bg-gradient-to-br ring-1 ring-inset ring-white/10",
                feltGradient,
                compact ? "px-2.5 py-2.5" : "px-3.5 py-3.5"
              )}
            >
              <div
                aria-hidden="true"
                className="bg-marajoara-subtle pointer-events-none absolute inset-0 opacity-45"
              />

              <div className="relative z-10 w-full">
                {showDecideOnSpot ? (
                  <div
                    className={cn(
                      "flex items-center justify-center rounded-lg border border-dashed border-white/35 bg-white/10 backdrop-blur-[1px]",
                      isSquare
                        ? "flex-col gap-1.5 px-2 py-2.5 text-center"
                        : "gap-2.5 px-3 py-2 text-left"
                    )}
                  >
                    <div
                      className={cn(
                        "flex shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/15 text-amber-200 shadow-xs",
                        compact ? "size-9" : "size-11"
                      )}
                    >
                      <Sparkles className={compact ? "size-4" : "size-5"} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1 text-[9px] font-semibold tracking-wider text-blue-100/90 uppercase">
                        <CategoryIcon className="size-2.5" />
                        {TABLE_CATEGORY_LABELS[category]}
                      </span>
                      <p
                        className={cn(
                          "font-extrabold leading-tight text-white",
                          compact ? "text-xs" : "text-sm"
                        )}
                      >
                        {category === "rpg"
                          ? "RPG a Decidir"
                          : "A Decidir na Hora"}
                      </p>
                      <p className="line-clamp-1 text-[10px] text-white/75">
                        Escolhe junto na mesa
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      "flex items-center",
                      isSquare
                        ? "flex-col gap-1.5 text-center"
                        : "gap-2.5 text-left"
                    )}
                  >
                    <div
                      className={cn(
                        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/95 p-1 shadow-lg ring-1 ring-white/40",
                        compact
                          ? isSquare
                            ? "size-14"
                            : "size-13"
                          : isSquare
                            ? "size-20"
                            : "size-18"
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

                    <div
                      className={cn(
                        "min-w-0 space-y-0.5",
                        isSquare ? "w-full" : "flex-1"
                      )}
                    >
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-blue-100 uppercase">
                        <CategoryIcon className="size-2.5" />
                        {TABLE_CATEGORY_LABELS[category]}
                      </span>
                      <p
                        className={cn(
                          "line-clamp-2 font-extrabold leading-tight text-white drop-shadow-xs",
                          compact ? "text-xs" : "text-sm"
                        )}
                      >
                        {gameTitle || TABLE_STATUS_LABELS[status]}
                      </p>
                      {extraGamesCount > 0 && (
                        <span className="inline-block rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white/90">
                          +{extraGamesCount}{" "}
                          {extraGamesCount === 1 ? "opção" : "opções"}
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
