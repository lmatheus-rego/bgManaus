"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { ManausMapMarker, MapMarkerKind } from "./manaus-map-inner";

export type { ManausMapMarker, MapMarkerKind };

const ManausMapInner = dynamic(() => import("./manaus-map-inner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin text-primary" />
      Carregando mapa de Manaus...
    </div>
  ),
});

interface ManausMapProps {
  markers: ManausMapMarker[];
  heightClassName?: string;
  showFilterBar?: boolean;
}

export function ManausMap({
  markers,
  heightClassName,
  showFilterBar,
}: ManausMapProps) {
  return (
    <ManausMapInner
      markers={markers}
      heightClassName={heightClassName}
      showFilterBar={showFilterBar}
    />
  );
}
