import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isLabgAdminRole } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";

interface LabgAdminBadgeProps {
  role?: string | null;
  compact?: boolean;
  className?: string;
}

export function LabgAdminBadge({
  role,
  compact = false,
  className,
}: LabgAdminBadgeProps) {
  if (!isLabgAdminRole(role)) return null;

  return (
    <Badge
      variant="outline"
      title="Administrador LABG — Gestão de Eventos, Ranking e Lugares"
      className={cn(
        "gap-1 border-primary/45 bg-gradient-to-r from-primary/15 via-primary/10 to-blue-700/15 font-bold text-primary shadow-2xs dark:text-red-300",
        compact ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-[11px]",
        className
      )}
    >
      <ShieldCheck className={compact ? "size-2.5" : "size-3"} />
      {compact ? "Admin LABG" : "Administrador LABG"}
    </Badge>
  );
}
