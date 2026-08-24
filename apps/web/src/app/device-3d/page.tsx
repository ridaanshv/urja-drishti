"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  HOTSPOTS,
  ComponentHotspot,
} from "@/components/Device3DViewer";
import {
  Zap,
  ArrowLeft,
  Layers,
  Volume2,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";

// Dynamic import without SSR for Three.js WebGL canvas
const Device3DViewer = dynamic(() => import("@/components/Device3DViewer"), {
  ssr: false,
});

export default function Device3DPage() {
  const [explodedPercent, setExplodedPercent] = useState<number>(0);
  const [renderMode, setRenderMode] = useState<"realistic" | "cyberpunk" | "blueprint">("realistic");
  const [showTransformer, setShowTransformer] = useState<boolean>(true);
  const [activeFrequencyHz, setActiveFrequencyHz] = useState<number>(300);
  const [selectedHotspot, setSelectedHotspot] = useState<ComponentHotspot | null>(null); // Default null so model is 100% visible!
  const [isControlsOpen, setIsControlsOpen] = useState<boolean>(true);

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 font-sans overflow-hidden select-none">
      {/* Top Header Bar */}
      <header className="flex items-center justify-between px-6 py-2.5 bg-slate-900/90 border-b border-slate-800 backdrop-blur-md shrink-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-3 py-1.5 rounded-xl text-xs font-bold transition-all border border-slate-700 shadow"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>SCADA Grid</span>
          </Link>

          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            <div className="p-1.5 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-xl shadow-lg shadow-cyan-500/20">
              <Zap className="w-4 h-4 text-slate-950 fill-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold tracking-tight text-white">
                  Urja-Drishti Edge-AI Sentinel
                </h1>
                <span className="text-[10px] bg-cyan-500/20 text-cyan-300 font-bold px-2 py-0.2 rounded-full border border-cyan-500/40">
                  3D CAD TWIN
                </span>
              </div>
              <p className="text-[10px] text-slate-400 -mt-0.5">
                Full 360° Interactive Hardware Architecture & Telemetry Model
              </p>
            </div>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsControlsOpen(!isControlsOpen)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isControlsOpen ? "Hide Controls" : "Show Controls"}</span>
          </button>

          <div className="hidden md:flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl text-xs border border-slate-700 font-mono">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-slate-300">WebGL 2.0 • 60 FPS</span>
          </div>

          <Link
            href="/"
            className="flex items-center gap-1.5 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-300 border border-yellow-500/40 px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
          >
            <span>Delhi Map</span>
          </Link>
        </div>
      </header>

      {/* Main 3D Canvas Area (Completely Unobstructed Full Screen) */}
      <div className="flex-1 w-full h-full relative min-h-0">
        {/* Full 3D WebGL Canvas */}
        <div className="absolute inset-0 w-full h-full">
          <Device3DViewer
            explodedPercent={explodedPercent}
            renderMode={renderMode}
            showTransformer={showTransformer}
            activeFrequencyHz={activeFrequencyHz}
            selectedHotspotId={selectedHotspot?.id}
            onSelectHotspot={(h) => setSelectedHotspot(h)}
          />
        </div>

        {/* Floating Quick Action Bar (Top Center) */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-slate-900/80 backdrop-blur-xl border border-slate-700/60 p-1.5 rounded-2xl shadow-2xl">
          {/* Exploded View Quick Buttons */}
          <div className="flex items-center gap-1 px-2 border-r border-slate-700/60">
            <button
              onClick={() => setExplodedPercent(0)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                explodedPercent === 0
                  ? "bg-cyan-500 text-slate-950 shadow"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              Assembled
            </button>
            <button
              onClick={() => setExplodedPercent(50)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                explodedPercent === 50
                  ? "bg-cyan-500 text-slate-950 shadow"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              Exploded 50%
            </button>
            <button
              onClick={() => setExplodedPercent(100)}
              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                explodedPercent === 100
                  ? "bg-cyan-500 text-slate-950 shadow"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              Full Teardown
            </button>
          </div>

          {/* Transformer Toggle */}
          <button
            onClick={() => setShowTransformer(!showTransformer)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${
              showTransformer
                ? "bg-slate-800 text-cyan-300 border-cyan-500/40"
                : "bg-slate-800/40 text-slate-400 border-slate-700"
            }`}
            title="Toggle 11kV Transformer Mounting Backdrop"
          >
            {showTransformer ? <Eye className="w-3.5 h-3.5 text-cyan-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
            <span>11kV Tank</span>
          </button>
        </div>

        {/* Left Collapsible Floating Controls Panel */}
        {isControlsOpen && (
          <aside className="absolute left-4 top-4 bottom-4 w-72 max-w-[calc(100vw-32px)] bg-slate-900/90 border border-slate-800/80 rounded-2xl backdrop-blur-xl p-4 flex flex-col justify-between z-20 shadow-2xl overflow-y-auto animate-in slide-in-from-left-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" /> 3D Assembly Controls
                </span>
                <button
                  onClick={() => setIsControlsOpen(false)}
                  className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Exploded Slider */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-300">Exploded Height</span>
                  <span className="text-xs font-mono font-bold text-cyan-300">{explodedPercent}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={explodedPercent}
                  onChange={(e) => setExplodedPercent(parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-2 bg-slate-800 rounded-lg appearance-none"
                />
              </div>

              {/* Acoustic Sonic Frequency Simulator */}
              <div className="pt-2 border-t border-slate-800">
                <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-2">
                  <Volume2 className="w-3.5 h-3.5 text-yellow-400" />
                  Acoustic Resonance Waves
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { hz: 100, label: "100Hz Normal", color: "border-green-500/40 text-green-400 bg-green-500/10" },
                    { hz: 300, label: "300Hz Core", color: "border-orange-500/40 text-orange-400 bg-orange-500/10" },
                    { hz: 500, label: "500Hz Winding", color: "border-purple-500/40 text-purple-400 bg-purple-500/10" },
                  ].map((freq) => (
                    <button
                      key={freq.hz}
                      onClick={() => setActiveFrequencyHz(freq.hz)}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-bold text-center border transition-all ${
                        activeFrequencyHz === freq.hz
                          ? `${freq.color} ring-2 ring-cyan-400/40 shadow-lg`
                          : "bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white"
                      }`}
                    >
                      {freq.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hardware Hotspots List */}
              <div className="pt-2 border-t border-slate-800">
                <span className="text-xs font-bold text-slate-300 block mb-1.5">
                  Component Inspector
                </span>
                <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                  {HOTSPOTS.map((h) => {
                    const isSelected = selectedHotspot?.id === h.id;
                    return (
                      <button
                        key={h.id}
                        onClick={() => setSelectedHotspot(h)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-between border ${
                          isSelected
                            ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow"
                            : "bg-slate-800/60 text-slate-300 border-slate-800 hover:bg-slate-800"
                        }`}
                      >
                        <span className="truncate">{h.title}</span>
                        <span className="text-[9px] text-slate-500 font-mono">{h.category}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Microcontroller Specs Footer */}
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-[10px] text-slate-400 space-y-0.5 mt-3">
              <div className="flex justify-between">
                <span>Sampling DMA:</span>
                <span className="text-slate-200 font-mono">2560 Hz</span>
              </div>
              <div className="flex justify-between">
                <span>FFT Bins:</span>
                <span className="text-slate-200 font-mono">Δf = 5.0 Hz</span>
              </div>
              <div className="flex justify-between">
                <span>LoRaWAN Region:</span>
                <span className="text-slate-200 font-mono">IN865 Band</span>
              </div>
            </div>
          </aside>
        )}

        {/* Right Floating Hardware Datasheet Card (Only shown when a component is clicked) */}
        {selectedHotspot && (
          <aside className="absolute right-4 top-4 bottom-4 w-80 max-w-[calc(100vw-32px)] bg-slate-900/95 border border-slate-800/90 rounded-2xl backdrop-blur-2xl p-4 flex flex-col justify-between z-20 shadow-2xl overflow-y-auto animate-in slide-in-from-right-4">
            <div className="space-y-3">
              {/* Header & Close Button */}
              <div className="flex items-start justify-between border-b border-slate-800 pb-2">
                <div>
                  <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest block">
                    {selectedHotspot.category}
                  </span>
                  <h3 className="text-sm font-extrabold text-white leading-tight">
                    {selectedHotspot.title}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedHotspot(null)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition-colors"
                  title="Close Datasheet"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Description */}
              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/80 p-2.5 rounded-xl border border-slate-800">
                {selectedHotspot.description}
              </p>

              {/* Technical Specifications */}
              <div>
                <span className="text-[11px] font-bold text-slate-300 block mb-1.5">
                  Technical Specifications
                </span>
                <div className="space-y-1">
                  {Object.entries(selectedHotspot.specs).map(([key, val]) => (
                    <div
                      key={key}
                      className="flex justify-between items-center bg-slate-800/70 px-2.5 py-1.5 rounded-lg border border-slate-700/50 text-[11px]"
                    >
                      <span className="text-slate-400 font-medium">{key}</span>
                      <span className="text-cyan-300 font-mono font-bold text-right ml-2">
                        {val}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Energy Harvesting Badge */}
            <div className="pt-2 border-t border-slate-800 mt-2">
              <div className="p-2.5 bg-gradient-to-r from-cyan-950/50 to-blue-950/50 border border-cyan-500/30 rounded-xl text-[10px] text-cyan-200">
                <span className="font-bold block mb-0.5">⚡ Autonomous Energy Harvesting</span>
                Runs continuously via magnetic induction + solar MPPT buffer.
              </div>
            </div>
          </aside>
        )}

        {/* Orbit Drag Helper Badge */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-900/80 backdrop-blur-md px-4 py-1.5 rounded-full border border-slate-700/60 text-[11px] text-slate-400 flex items-center gap-2 pointer-events-none shadow-xl z-10">
          <span>🖱️ Click & Drag to 360° Rotate</span>
          <span>•</span>
          <span>📜 Scroll to Zoom</span>
        </div>
      </div>
    </div>
  );
}
