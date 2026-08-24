"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { DELHI_TRANSFORMERS, DELHI_FEEDER_LINES, DelhiTransformer } from "../data/delhiTransformers";
import { Zap, Radio, AlertTriangle, CheckCircle, Navigation, ShieldAlert, Filter, Layers } from "lucide-react";

interface FeederMapProps {
  onSelectTransformer?: (dtr: DelhiTransformer) => void;
  onDispatchLineman?: (dtr: DelhiTransformer) => void;
  dispatchedDtrIds?: number[];
}

function getHealthColor(thi: number, isDispatched?: boolean): string {
  if (isDispatched) return "#38bdf8"; // Cyan blue for dispatched
  if (thi >= 85) return "#22c55e"; // Emerald green
  if (thi >= 70) return "#eab308"; // Amber gold
  if (thi >= 45) return "#f97316"; // Orange warning
  return "#ef4444"; // Critical red
}

export default function FeederMap({
  onSelectTransformer,
  onDispatchLineman,
  dispatchedDtrIds = [],
}: FeederMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const polylinesLayerRef = useRef<L.LayerGroup | null>(null);

  const [selectedZone, setSelectedZone] = useState<string>("All");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("All");
  const [showFeeders, setShowFeeders] = useState<boolean>(true);
  const [activePopupDtr, setActivePopupDtr] = useState<DelhiTransformer | null>(null);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Center on New Delhi
    const map = L.map(mapContainerRef.current, {
      center: [28.6139, 77.2090],
      zoom: 11,
      zoomControl: false,
      attributionControl: false,
    });

    // High-resolution dark GIS tiles (CartoDB Dark Matter)
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 19,
      subdomains: "abcd",
    }).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);

    const polylinesGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    polylinesLayerRef.current = polylinesGroup;
    markersLayerRef.current = markersGroup;
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Render Feeder Line Polylines
  useEffect(() => {
    const polylinesGroup = polylinesLayerRef.current;
    if (!polylinesGroup) return;

    polylinesGroup.clearLayers();

    if (!showFeeders) return;

    DELHI_FEEDER_LINES.forEach((feeder) => {
      const polyline = L.polyline(feeder.coordinates, {
        color: feeder.color,
        weight: 3,
        opacity: 0.75,
        dashArray: "6, 8",
      });

      polyline.bindTooltip(
        `<div style="font-weight:700; font-size:11px; color:#38bdf8;">${feeder.name} (${feeder.voltage})</div><div style="font-size:10px; color:#94a3b8;">${feeder.discom}</div>`,
        { sticky: true, className: "delhi-feeder-tooltip" }
      );

      polylinesGroup.addLayer(polyline);
    });
  }, [showFeeders]);

  // Render Transformer Markers with Glowing Radial Pulsing
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    const map = mapInstanceRef.current;
    if (!markersGroup || !map) return;

    markersGroup.clearLayers();

    const filtered = DELHI_TRANSFORMERS.filter((dtr) => {
      const zoneMatch = selectedZone === "All" || dtr.zone === selectedZone;
      const isDispatched = dispatchedDtrIds.includes(dtr.id);
      let severityMatch = true;
      if (selectedSeverity === "Critical") severityMatch = dtr.thi_score < 45;
      else if (selectedSeverity === "Warning") severityMatch = dtr.thi_score >= 45 && dtr.thi_score < 70;
      else if (selectedSeverity === "Healthy") severityMatch = dtr.thi_score >= 70;
      else if (selectedSeverity === "Dispatched") severityMatch = isDispatched;

      return zoneMatch && severityMatch;
    });

    filtered.forEach((dtr) => {
      const isDispatched = dispatchedDtrIds.includes(dtr.id);
      const color = getHealthColor(dtr.thi_score, isDispatched);
      const isCritical = dtr.thi_score < 45 && !isDispatched;

      // Custom animated HTML pin
      const iconHtml = `
        <div style="position:relative; width:32px; height:32px; display:flex; align-items:center; justify-content:center; cursor:pointer;">
          ${
            isCritical
              ? `<div style="position:absolute; width:28px; height:28px; border-radius:50%; background-color:${color}; opacity:0.6; animation:ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>`
              : ""
          }
          <div style="
            width: 18px;
            height: 18px;
            background: ${color};
            border: 2.5px solid #0f172a;
            border-radius: 50%;
            box-shadow: 0 0 14px ${color};
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 0.2s;
          ">
            <span style="font-size:8px; font-weight:800; color:#0f172a;">⚡</span>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: "custom-dtr-pin",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([dtr.latitude, dtr.longitude], { icon: customIcon });

      marker.on("click", () => {
        setActivePopupDtr(dtr);
        if (onSelectTransformer) onSelectTransformer(dtr);
      });

      marker.bindTooltip(
        `<div style="font-weight:700; font-size:12px; color:#fff;">${dtr.name}</div>
         <div style="font-size:10px; color:${color}; font-weight:600;">THI: ${dtr.thi_score}% • ${isDispatched ? "LINEMAN DISPATCHED" : dtr.fault_label}</div>`,
        { offset: [0, -10], direction: "top", className: "delhi-marker-tooltip" }
      );

      markersGroup.addLayer(marker);
    });
  }, [selectedZone, selectedSeverity, dispatchedDtrIds, onSelectTransformer]);

  const handleZoneChange = (zone: string) => {
    setSelectedZone(zone);
    const map = mapInstanceRef.current;
    if (!map) return;

    if (zone === "South") map.flyTo([28.5350, 77.2300], 12, { duration: 1.2 });
    else if (zone === "Central") map.flyTo([28.6400, 77.2100], 13, { duration: 1.2 });
    else if (zone === "North") map.flyTo([28.7145, 77.1275], 13, { duration: 1.2 });
    else if (zone === "West") map.flyTo([28.6100, 77.0600], 12, { duration: 1.2 });
    else if (zone === "East") map.flyTo([28.6083, 77.2954], 13, { duration: 1.2 });
    else map.flyTo([28.6139, 77.2090], 11, { duration: 1.2 });
  };

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex flex-col">
      {/* Top Map Controls Bar */}
      <div className="absolute top-3 left-3 z-[1000] flex flex-wrap items-center gap-2 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-700/60 shadow-xl">
        <div className="flex items-center gap-1 px-2 text-xs font-bold text-cyan-400">
          <Navigation className="w-3.5 h-3.5" />
          <span>Delhi NCR Grid</span>
        </div>

        {/* Zone Selector */}
        <select
          value={selectedZone}
          onChange={(e) => handleZoneChange(e.target.value)}
          className="bg-slate-800 text-slate-200 text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-700 focus:outline-none focus:border-cyan-400"
        >
          <option value="All">All Delhi Zones</option>
          <option value="South">South Delhi (BRPL)</option>
          <option value="Central">Central Delhi (BYPL)</option>
          <option value="North">North Delhi (TPDDL)</option>
          <option value="West">West Delhi (BRPL)</option>
          <option value="East">East Delhi (BYPL)</option>
        </select>

        {/* Severity Filter */}
        <select
          value={selectedSeverity}
          onChange={(e) => setSelectedSeverity(e.target.value)}
          className="bg-slate-800 text-slate-200 text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-700 focus:outline-none focus:border-cyan-400"
        >
          <option value="All">All Statuses</option>
          <option value="Critical">🔴 Critical (&lt;45%)</option>
          <option value="Warning">🟠 Warnings (45-69%)</option>
          <option value="Healthy">🟢 Healthy (70%+)</option>
          <option value="Dispatched">⚡ Dispatched Units</option>
        </select>

        {/* Toggle Feeders */}
        <button
          onClick={() => setShowFeeders(!showFeeders)}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
            showFeeders
              ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
              : "bg-slate-800 text-slate-400 hover:text-white"
          }`}
          title="Toggle 11kV Feeder Lines"
        >
          <Layers className="w-3.5 h-3.5" />
          11kV Lines
        </button>
      </div>

      {/* Main Leaflet Map Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Selected DTR Popup / Action Card */}
      {activePopupDtr && (
        <div className="absolute bottom-3 left-3 right-3 z-[1000] bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-xl p-4 shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full inline-block animate-pulse"
                  style={{
                    backgroundColor: getHealthColor(
                      activePopupDtr.thi_score,
                      dispatchedDtrIds.includes(activePopupDtr.id)
                    ),
                  }}
                />
                <h3 className="font-bold text-sm text-white">{activePopupDtr.name}</h3>
                <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700">
                  {activePopupDtr.voltage_rating}
                </span>
                <span className="text-[10px] bg-cyan-500/10 text-cyan-400 font-mono px-2 py-0.5 rounded-full">
                  {activePopupDtr.discom}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Substation: {activePopupDtr.substation} • QR: {activePopupDtr.qr_key}
              </p>
            </div>

            <button
              onClick={() => setActivePopupDtr(null)}
              className="text-slate-400 hover:text-white text-xs px-2 py-1 bg-slate-800 rounded-md"
            >
              ✕
            </button>
          </div>

          {/* Real-time Telemetry Metrics Grid */}
          <div className="grid grid-cols-4 gap-2 my-3 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800 text-center">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">THI Score</span>
              <span
                className="text-base font-extrabold"
                style={{
                  color: getHealthColor(
                    activePopupDtr.thi_score,
                    dispatchedDtrIds.includes(activePopupDtr.id)
                  ),
                }}
              >
                {activePopupDtr.thi_score}%
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">ΔT Rise</span>
              <span
                className={`text-base font-extrabold ${
                  activePopupDtr.delta_t_celsius > 25 ? "text-red-400" : "text-amber-400"
                }`}
              >
                {activePopupDtr.delta_t_celsius.toFixed(1)}°C
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">H3 (300Hz)</span>
              <span className="text-base font-extrabold text-cyan-400">
                {activePopupDtr.h3_ratio.toFixed(3)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">H5 (500Hz)</span>
              <span className="text-base font-extrabold text-purple-400">
                {activePopupDtr.h5_ratio.toFixed(3)}
              </span>
            </div>
          </div>

          {/* Fault Diagnosis & Action */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="text-xs text-slate-300 flex-1 truncate">
              <span className="text-amber-400 font-semibold">Diagnosis: </span>
              {activePopupDtr.fault_label}
            </div>

            <div className="flex items-center gap-2">
              {dispatchedDtrIds.includes(activePopupDtr.id) ? (
                <div className="flex items-center gap-1.5 bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-3 py-1.5 rounded-lg text-xs font-bold">
                  <Radio className="w-3.5 h-3.5 animate-spin" />
                  Lineman En-Route
                </div>
              ) : (
                <button
                  onClick={() => {
                    if (onDispatchLineman) onDispatchLineman(activePopupDtr);
                  }}
                  className="flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs shadow-lg shadow-red-900/30 transition-transform active:scale-95"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Dispatch Lineman
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Map Legend */}
      <div className="absolute bottom-3 right-3 z-[999] bg-slate-900/85 backdrop-blur-sm rounded-lg px-3 py-2 text-[11px] space-y-1 border border-slate-800 shadow-lg pointer-events-none">
        <div className="flex items-center gap-2 text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> Healthy (70-100%)
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" /> Warning (45-69%)
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Critical (&lt;45%)
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Dispatched Unit
        </div>
      </div>
    </div>
  );
}
