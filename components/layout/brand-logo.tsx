import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
}

export function BrandLogo({
  size = "md",
  showSubtitle = true,
  className,
}: BrandLogoProps) {
  const iconSize =
    size === "sm" ? "size-9" : size === "lg" ? "size-12" : "size-10";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-gradient-to-br from-[#0d3b2b] via-[#102e23] to-[#2c1e08] p-1.5 shadow-md",
          iconSize
        )}
      >
        <svg
          viewBox="0 0 64 64"
          className="size-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Hexágono / Tabuleiro externo dourado */}
          <polygon
            points="32,4 56,18 56,46 32,60 8,46 8,18"
            fill="#0b1f18"
            stroke="url(#goldGrad)"
            strokeWidth="2.8"
          />
          {/* Grafismo marajoara sutil */}
          <path
            d="M16 23 L22 19 L22 27 Z M48 23 L42 19 L42 27 Z"
            fill="#10b981"
            fillOpacity="0.35"
          />
          {/* D20 (RPG) + Meeple integrado */}
          <polygon
            points="32,12 46,23 41,40 23,40 18,23"
            fill="#10b981"
            fillOpacity="0.18"
            stroke="#34d399"
            strokeWidth="2"
          />
          <path
            d="M32 12 L32 25 M18 23 L32 25 L46 23 M23 40 L32 25 L41 40"
            stroke="#34d399"
            strokeWidth="1.4"
            strokeOpacity="0.7"
          />
          {/* Silhueta de Meeple dourado ao centro */}
          <circle cx="32" cy="21" r="3.6" fill="#fbbf24" />
          <path
            d="M25.5 34.5 C25.5 29.5 28.2 26.5 32 26.5 C35.8 26.5 38.5 29.5 38.5 34.5 L36 37.5 L28 37.5 Z"
            fill="#fbbf24"
          />
          {/* Onda do Encontro das Águas */}
          <path
            d="M16 45 C22 42 27 48 32 45 C37 42 42 48 48 45"
            stroke="#38bdf8"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="goldGrad" x1="8" y1="4" x2="56" y2="60">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="flex flex-col leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "font-extrabold tracking-tight text-foreground",
              size === "lg" ? "text-lg" : "text-base"
            )}
          >
            Mesa Aberta{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-amber-300 bg-clip-text text-transparent">
              Manaus
            </span>
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[11px] font-medium text-muted-foreground">
            Board Games &amp; RPG • LABG
          </span>
        )}
      </div>
    </div>
  );
}
