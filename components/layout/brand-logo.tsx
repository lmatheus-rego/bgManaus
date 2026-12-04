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
      ? "size-9"
      : size === "lg"
        ? "size-14"
        : size === "xl"
          ? "size-20"
          : "size-11";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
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
                ? "text-xl"
                : size === "lg"
                  ? "text-lg"
                  : "text-base"
            )}
          >
            Mesa Aberta{" "}
            <span className="text-primary dark:text-amber-400">Manaus</span>
          </span>
          {showSubtitle && (
            <span className="text-[11px] font-medium text-muted-foreground">
              Board Games &amp; RPG • LABG
            </span>
          )}
        </div>
      )}
    </div>
  );
}
