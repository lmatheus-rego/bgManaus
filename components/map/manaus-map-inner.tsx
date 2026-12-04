"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { MapPin } from "lucide-react";
import { MANAUS_CENTER_COORDS } from "@/lib/constants/manaus";
import { cn } from "@/lib/utils";

export type MapMarkerKind = "table" | "event" | "venue";

export interface ManausMapMarker {
  id: string;
  kind: MapMarkerKind;
  title: string;
  subtitle?: string;
  neighborhood: string;
  addressLabel?: string | null;
  lat: number;
  lng: number;
  href: string;
  badgeText?: string;
}

interface ManausMapInnerProps {
  markers: ManausMapMarker[];
  heightClassName?: string;
  showFilterBar?: boolean;
}

const KIND_STYLE: Record<
  MapMarkerKind,
  { color: string; border: string; label: string }
> = {
  table: {
    color: "#10b981",
    border: "#a7f3d0",
    label: "Mesas",
  },
  event: {
    color: "#f59e0b",
    border: "#fde68a",
    label: "Eventos",
  },
  venue: {
    color: "#38bdf8",
    border: "#bae6fd",
    label: "Lugares / Lojas",
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function ManausMapInner({
  markers,
  heightClassName = "h-[380px]",
  showFilterBar = true,
}: ManausMapInnerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [activeKinds, setActiveKinds] = useState<MapMarkerKind[]>([
    "table",
    "event",
    "venue",
  ]);

  const availableKinds = useMemo(() => {
    const set = new Set(markers.map((m) => m.kind));
    return Array.from(set);
  }, [markers]);

  const filteredMarkers = useMemo(
    () => markers.filter((m) => activeKinds.includes(m.kind)),
    [markers, activeKinds]
  );

  function toggleKind(kind: MapMarkerKind) {
    setActiveKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  }

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [MANAUS_CENTER_COORDS.lat, MANAUS_CENTER_COORDS.lng],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; CARTO',
        subdomains: "abcd",
        maxZoom: 19,
      }
    ).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (filteredMarkers.length === 0) {
      map.setView([MANAUS_CENTER_COORDS.lat, MANAUS_CENTER_COORDS.lng], 12);
      return;
    }

    // Deslocamento determinístico mínimo para marcadores no mesmo bairro não ficarem sobrepostos
    const coordCount = new Map<string, number>();

    const bounds: L.LatLngExpression[] = [];

    for (const marker of filteredMarkers) {
      const key = `${marker.lat.toFixed(4)},${marker.lng.toFixed(4)}`;
      const index = coordCount.get(key) ?? 0;
      coordCount.set(key, index + 1);

      const angle = index * 1.15;
      const offset = index === 0 ? 0 : 0.0018 * Math.ceil(index / 3);
      const lat = marker.lat + Math.sin(angle) * offset;
      const lng = marker.lng + Math.cos(angle) * offset;

      bounds.push([lat, lng]);

      const style = KIND_STYLE[marker.kind];
      const circle = L.circleMarker([lat, lng], {
        radius: 9,
        color: style.border,
        weight: 2,
        fillColor: style.color,
        fillOpacity: 0.9,
      });

      const badgeHtml = marker.badgeText
        ? `<span style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;background:${style.color}26;color:${style.border};border:1px solid ${style.color}55;margin-bottom:6px;">${escapeHtml(marker.badgeText)}</span>`
        : "";

      const subtitleHtml = marker.subtitle
        ? `<p style="margin:4px 0 0;font-size:12px;color:#9cb2a8;">${escapeHtml(marker.subtitle)}</p>`
        : "";

      const addressHtml = marker.addressLabel
        ? `<p style="margin:4px 0 0;font-size:11px;color:#e6efeb;">📍 ${escapeHtml(marker.addressLabel)}</p>`
        : `<p style="margin:4px 0 0;font-size:11px;color:#9cb2a8;">📍 Bairro: ${escapeHtml(marker.neighborhood)}</p>`;

      const popupHtml = `
        <div style="min-width:200px;max-width:260px;font-family:inherit;">
          ${badgeHtml}
          <p style="margin:0;font-size:13px;font-weight:700;color:#f2f6f4;line-height:1.3;">${escapeHtml(marker.title)}</p>
          ${subtitleHtml}
          ${addressHtml}
          <a href="${escapeHtml(marker.href)}" style="display:inline-block;margin-top:8px;padding:4px 10px;border-radius:6px;background:${style.color};color:#032219;font-size:11px;font-weight:700;text-decoration:none;">
            Ver detalhes →
          </a>
        </div>
      `;

      circle.bindPopup(popupHtml);
      circle.addTo(group);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 14 });
    }
  }, [filteredMarkers]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {showFilterBar && availableKinds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <MapPin className="size-3.5 text-primary" />
            <span>Mapa Comunitário de Manaus ({filteredMarkers.length} pontos)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {availableKinds.map((kind) => {
              const info = KIND_STYLE[kind];
              const active = activeKinds.includes(kind);
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => toggleKind(kind)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-opacity",
                    active ? "opacity-100" : "opacity-45"
                  )}
                  style={{
                    borderColor: `${info.color}66`,
                    backgroundColor: `${info.color}22`,
                    color: info.border,
                  }}
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: info.color }}
                  />
                  {info.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div ref={mapContainerRef} className={cn("w-full", heightClassName)} />
    </div>
  );
}
