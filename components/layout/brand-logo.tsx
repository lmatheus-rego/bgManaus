import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showSubtitle?: boolean;
  showText?: boolean;
  className?: string;
}

export function BrandLogo({
  size = "md",
  showSubtitle = true,
  showText = true,
  className,
}: BrandLogoProps) {
  const imageSize =
    size === "sm"
      ? "size-8 sm:size-9"
      : size === "lg"
        ? "size-12 sm:size-14"
        : size === "xl"
          ? "size-16 sm:size-20"
          : "size-9 sm:size-11";

  return (
    <div className={cn("inline-flex items-center gap-2 sm:gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-mesa-aberta.png"
        alt="Mesa Aberta Manaus"
        className={cn("shrink-0 object-contain drop-shadow-sm", imageSize)}
      />

      {showText && (
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              "font-extrabold tracking-tight text-foreground",
              size === "xl"
                ? "text-lg sm:text-xl"
                : size === "lg"
                  ? "text-base sm:text-lg"
                  : "text-sm sm:text-base"
            )}
          >
            Mesa Aberta{" "}
            <span className="text-primary dark:text-amber-400">Manaus</span>
          </span>
          {showSubtitle && (
            <span className="hidden text-[11px] font-medium text-muted-foreground sm:block">
              Board Games &amp; RPG • LABG
            </span>
          )}
        </div>
      )}
    </div>
  );
}
