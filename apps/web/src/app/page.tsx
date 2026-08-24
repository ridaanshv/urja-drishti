"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useLiveTelemetry } from "@/hooks/useLiveTelemetry";
import { useAuth } from "@/hooks/useAuth";
import SpectralDiagnosticsPanel from "@/components/SpectralDiagnosticsPanel";
import DispatchPanel from "@/components/DispatchPanel";
import TelemetryTable from "@/components/TelemetryTable";
import LoginModal from "@/components/LoginModal";
import { Zap, Wifi, WifiOff, User, LogOut } from "lucide-react";

// Dynamic import for Mapbox (no SSR — it needs the DOM)
const FeederMap = dynamic(() => import("@/components/FeederMap"), { ssr: false });

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8080/ws";

export default function Dashboard() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const { telemetry, tickets, connected } = useLiveTelemetry(WS_URL);

  // Derive marker data from latest telemetry (using synthetic geo positions for demo)
  const markerMap = new Map<number, any>();
  telemetry.forEach((t) => {
    if (!markerMap.has(t.device_id)) {
      // Generate pseudo-random but deterministic positions based on device_id
      const seed = t.device_id;
      const lat = 18.5 + ((seed * 7 + 13) % 100) / 10.0; // ~18.5 - 28.5
      const lng = 72.0 + ((seed * 11 + 7) % 100) / 10.0;  // ~72.0 - 82.0
      markerMap.set(t.device_id, {
        id: t.device_id,
        device_id: t.device_id,
        lat,
        lng,
        thi_score: t.thi_score,
        fault_code: t.fault_code,
      });
    }
  });
  const markers = Array.from(markerMap.values());

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100">
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {/* Header Bar */}
      <header className="flex items-center justify-between px-6 py-3 bg-slate-900/80 border-b border-slate-800 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Urja-Drishti SCADA</h1>
            <p className="text-[11px] text-slate-400 -mt-0.5">Predictive Health Monitoring Grid</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-1.5 text-xs px-3 py-1 rounded-full ${connected ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>
            {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {connected ? "Live" : "Disconnected"}
          </div>
          <div className="text-xs text-slate-500">
            {telemetry.length} readings | {tickets.length} tickets
          </div>

          {isAuthenticated && user ? (
            <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
              <div className="text-right">
                <div className="text-xs font-semibold text-white">{user.name}</div>
                <div className="text-[10px] text-cyan-400 font-mono">{user.role}</div>
              </div>
              <button
                onClick={logout}
                title="Logout"
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsLoginModalOpen(true)}
              className="flex items-center gap-1.5 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200"
            >
              <User className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-12 grid-rows-6 gap-3 p-3 min-h-0 overflow-hidden">
        {/* Feeder Map — Left Column */}
        <div className="col-span-5 row-span-4">
          {MAPBOX_TOKEN ? (
            <FeederMap
              markers={markers}
              accessToken={MAPBOX_TOKEN}
              onMarkerClick={(m) => router.push(`/transformer/${m.device_id}`)}
            />
          ) : (
            <div className="bg-slate-800/80 rounded-xl h-full flex flex-col items-center justify-center text-slate-500 p-6">
              <Zap className="w-12 h-12 mb-3 text-slate-600" />
              <p className="text-sm font-medium text-center">
                Set <code className="bg-slate-700 px-1.5 py-0.5 rounded text-xs text-cyan-400">NEXT_PUBLIC_MAPBOX_TOKEN</code> in your <code className="bg-slate-700 px-1.5 py-0.5 rounded text-xs">.env.local</code> to enable the Feeder Map.
              </p>
            </div>
          )}
        </div>

        {/* Spectral Diagnostics — Top Right */}
        <div className="col-span-7 row-span-3">
          <SpectralDiagnosticsPanel telemetry={telemetry} />
        </div>

        {/* Dispatch Queue — Bottom Right */}
        <div className="col-span-7 row-span-3">
          <DispatchPanel tickets={tickets} />
        </div>

        {/* Telemetry Table — Bottom Left */}
        <div className="col-span-5 row-span-2">
          <TelemetryTable telemetry={telemetry} />
        </div>
      </div>
    </div>
  );
}
