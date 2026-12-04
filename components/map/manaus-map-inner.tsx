"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { useTheme } from "next-themes";
import { ExternalLink, Globe, MapPin } from "lucide-react";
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
  { color: string; lightText: string; darkText: string; label: string }
> = {
  table: {
    color: "#1f6e3d",
    lightText: "#14532d",
    darkText: "#a7f3d0",
    label: "Mesas",
  },
  event: {
    color: "#d97706",
    lightText: "#92400e",
    darkText: "#fde68a",
    label: "Eventos",
  },
  venue: {
    color: "#0284c7",
    lightText: "#075985",
    darkText: "#bae6fd",
    label: "Lugares",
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

const OSM_EMBED_URL =
  "https://www.openstreetmap.org/export/embed.html?bbox=-60.115%2C-3.168%2C-59.915%2C-2.995&layer=mapnik";

export default function ManausMapInner({
  markers,
  heightClassName = "h-[380px]",
  showFilterBar = true,
}: ManausMapInnerProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [mapMode, setMapMode] = useState<"interactive" | "iframe">(
    "interactive"
  );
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
    if (mapMode !== "interactive") return;
    const container = mapContainerRef.current;
    if (!container) return;

    if (!mapInstanceRef.current) {
      const map = L.map(container, {
        center: [MANAUS_CENTER_COORDS.lat, MANAUS_CENTER_COORDS.lng],
        zoom: 12,
        scrollWheelZoom: false,
      });

      const tileUrl = isDark
        ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

      const tileLayer = L.tileLayer(tileUrl, {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; CARTO',
        subdomains: "abcd",
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
      layerGroupRef.current = group;
      tileLayerRef.current = tileLayer;

      const resizeTimer = setTimeout(() => {
        map.invalidateSize();
      }, 150);

      const observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(container);

      return () => {
        clearTimeout(resizeTimer);
        observer.disconnect();
        map.remove();
        mapInstanceRef.current = null;
        layerGroupRef.current = null;
        tileLayerRef.current = null;
      };
    }

    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapMode]);

  useEffect(() => {
    if (mapMode !== "interactive") return;
    const map = mapInstanceRef.current;
    const tileLayer = tileLayerRef.current;
    if (!map || !tileLayer) return;

    const nextUrl = isDark
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
    tileLayer.setUrl(nextUrl);
  }, [isDark, mapMode]);

  useEffect(() => {
    if (mapMode !== "interactive") return;
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (filteredMarkers.length === 0) {
      map.setView([MANAUS_CENTER_COORDS.lat, MANAUS_CENTER_COORDS.lng], 12);
      map.invalidateSize();
      return;
    }

    const coordCount = new Map<string, number>();
    const bounds: L.LatLngExpression[] = [];

    const titleColor = isDark ? "#f5f2eb" : "#1e241c";
    const subColor = isDark ? "#a8b5ab" : "#5c5749";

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
      const badgeTextColor = isDark ? style.darkText : style.lightText;
      const circle = L.circleMarker([lat, lng], {
        radius: 9,
        color: isDark ? style.darkText : "#ffffff",
        weight: 2,
        fillColor: style.color,
        fillOpacity: 0.92,
      });

      const badgeHtml = marker.badgeText
        ? `<span style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;background:${style.color}22;color:${badgeTextColor};border:1px solid ${style.color}55;margin-bottom:6px;">${escapeHtml(marker.badgeText)}</span>`
        : "";

      const subtitleHtml = marker.subtitle
        ? `<p style="margin:4px 0 0;font-size:12px;color:${subColor};">${escapeHtml(marker.subtitle)}</p>`
        : "";

      const addressHtml = marker.addressLabel
        ? `<p style="margin:4px 0 0;font-size:11px;color:${titleColor};">📍 ${escapeHtml(marker.addressLabel)}</p>`
        : `<p style="margin:4px 0 0;font-size:11px;color:${subColor};">📍 ${escapeHtml(marker.neighborhood)}</p>`;

      const popupHtml = `
        <div style="min-width:200px;max-width:260px;font-family:inherit;">
          ${badgeHtml}
          <p style="margin:0;font-size:13px;font-weight:700;color:${titleColor};line-height:1.3;">${escapeHtml(marker.title)}</p>
          ${subtitleHtml}
          ${addressHtml}
          <a href="${escapeHtml(marker.href)}" style="display:inline-block;margin-top:8px;padding:4px 10px;border-radius:6px;background:${style.color};color:#ffffff;font-size:11px;font-weight:700;text-decoration:none;">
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
    map.invalidateSize();
  }, [filteredMarkers, mapMode, isDark]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          <MapPin className="size-3.5 text-primary" />
          <span className="font-medium text-foreground">
            Mapa de Manaus ({filteredMarkers.length} pontos)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showFilterBar &&
            mapMode === "interactive" &&
            availableKinds.map((kind) => {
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
                    backgroundColor: `${info.color}1a`,
                    color: isDark ? info.darkText : info.lightText,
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

          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/70 p-0.5">
            <button
              type="button"
              onClick={() => setMapMode("interactive")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
                mapMode === "interactive"
                  ? "bg-primary/20 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Pinos
            </button>
            <button
              type="button"
              onClick={() => setMapMode("iframe")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
                mapMode === "iframe"
                  ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Globe className="size-3" />
              Mapa Iframe
            </button>
          </div>
        </div>
      </div>

      {mapMode === "interactive" ? (
        <div
          ref={mapContainerRef}
          className={cn("w-full min-h-[320px]", heightClassName)}
        />
      ) : (
        <div className="relative">
          <iframe
            title="Mapa de Manaus - OpenStreetMap"
            src={OSM_EMBED_URL}
            className={cn("w-full border-0 min-h-[320px]", heightClassName)}
            loading="lazy"
          />
          <a
            href="https://www.openstreetmap.org/#map=12/-3.1019/-60.0250"
            target="_blank"
            rel="noopener noreferrer"
            className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-md hover:text-primary"
          >
            Abrir mapa completo
            <ExternalLink className="size-3" />
          </a>
        </div>
      )}
    </div>
  );
}
