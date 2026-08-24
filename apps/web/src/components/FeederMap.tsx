"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

interface TransformerMarker {
  id: number;
  device_id: number;
  lat: number;
  lng: number;
  thi_score: number;
  fault_code: number;
}

interface FeederMapProps {
  markers: TransformerMarker[];
  accessToken: string;
  onMarkerClick?: (marker: TransformerMarker) => void;
}

function getHealthColor(thi: number): string {
  if (thi >= 85) return "#22c55e"; // green
  if (thi >= 70) return "#eab308"; // amber
  if (thi >= 45) return "#f97316"; // orange
  return "#ef4444"; // red
}

function getPulseClass(thi: number): string {
  if (thi < 45) return "pulse-critical";
  if (thi < 70) return "pulse-warning";
  return "";
}

export default function FeederMap({ markers, accessToken, onMarkerClick }: FeederMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    mapboxgl.accessToken = accessToken;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [78.9629, 20.5937], // Center of India
      zoom: 5,
      pitch: 45,
      bearing: -10,
    });

    map.addControl(new mapboxgl.NavigationControl(), "top-right");
    map.addControl(new mapboxgl.FullscreenControl(), "top-right");

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [accessToken]);

  // Update markers when data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    markers.forEach((m) => {
      const color = getHealthColor(m.thi_score);
      const pulseClass = getPulseClass(m.thi_score);

      const el = document.createElement("div");
      el.className = `marker-dot ${pulseClass}`;
      el.style.cssText = `
        width: 16px;
        height: 16px;
        background-color: ${color};
        border-radius: 50%;
        border: 2px solid rgba(255,255,255,0.6);
        cursor: pointer;
        box-shadow: 0 0 8px ${color}80;
        transition: all 0.3s ease;
      `;

      el.addEventListener("mouseenter", () => {
        el.style.transform = "scale(1.5)";
        el.style.boxShadow = `0 0 20px ${color}`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "scale(1)";
        el.style.boxShadow = `0 0 8px ${color}80`;
      });

      const popup = new mapboxgl.Popup({ offset: 25, closeButton: false }).setHTML(`
        <div style="background:#1e293b; color:#e2e8f0; padding:12px; border-radius:8px; min-width:180px; font-family:system-ui;">
          <div style="font-weight:700; font-size:14px; margin-bottom:6px; color:#38bdf8;">
            DTR-${m.device_id.toString(16).toUpperCase().padStart(4, "0")}
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <span style="color:#94a3b8;">THI Score</span>
            <span style="color:${color}; font-weight:600;">${m.thi_score}%</span>
          </div>
          <div style="display:flex; justify-content:space-between;">
            <span style="color:#94a3b8;">Fault Code</span>
            <span style="font-weight:600;">0x${m.fault_code.toString(16).toUpperCase().padStart(2, "0")}</span>
          </div>
        </div>
      `);

      const marker = new mapboxgl.Marker(el)
        .setLngLat([m.lng, m.lat])
        .setPopup(popup)
        .addTo(map);

      if (onMarkerClick) {
        el.addEventListener("click", () => onMarkerClick(m));
      }

      markersRef.current.push(marker);
    });
  }, [markers, onMarkerClick]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full" />
      {/* Legend overlay */}
      <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-sm rounded-lg px-3 py-2 text-xs space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Healthy (85-100)
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-yellow-500 inline-block" /> Amber (70-84)
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-orange-500 inline-block" /> Warning (45-69)
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Critical (&lt;45)
        </div>
      </div>
    </div>
  );
}
