"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveTelemetry } from "@/hooks/useLiveTelemetry";
import { useAuth } from "@/hooks/useAuth";
import SpectralDiagnosticsPanel from "@/components/SpectralDiagnosticsPanel";
import DispatchPanel from "@/components/DispatchPanel";
import TelemetryTable from "@/components/TelemetryTable";
import LoginModal from "@/components/LoginModal";
import LinemanCompanionModal from "@/components/LinemanCompanionModal";
import { DELHI_TRANSFORMERS, DelhiTransformer } from "@/data/delhiTransformers";
import { Zap, Wifi, WifiOff, User, LogOut, Smartphone, AlertCircle, Radio, CheckCircle } from "lucide-react";

// Dynamic import for Leaflet / GIS Map (no SSR)
const FeederMap = dynamic(() => import("@/components/FeederMap"), { ssr: false });

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8080/ws";

export default function Dashboard() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [companionModalDtr, setCompanionModalDtr] = useState<DelhiTransformer | null>(null);
  const [dispatchedDtrIds, setDispatchedDtrIds] = useState<number[]>([1]); // Default Hauz Khas dispatched for demo
  const [dispatchAlertToast, setDispatchAlertToast] = useState<string | null>(null);

  const { telemetry: liveTelemetry, tickets, connected } = useLiveTelemetry(WS_URL);

  // Combine live WebSocket telemetry with rich Delhi Transformer telemetry
  const combinedTelemetry = useMemo(() => {
    const delhiTelemetry = DELHI_TRANSFORMERS.map((dtr) => ({
      time: new Date(),
      device_id: dtr.device_id,
      thi_score: dispatchedDtrIds.includes(dtr.id) ? 96 : dtr.thi_score,
      fault_code: dispatchedDtrIds.includes(dtr.id) ? 0 : dtr.fault_code,
      confidence: dtr.confidence,
      h3_ratio: dispatchedDtrIds.includes(dtr.id) ? 0.12 : dtr.h3_ratio,
      h5_ratio: dispatchedDtrIds.includes(dtr.id) ? 0.08 : dtr.h5_ratio,
      delta_t_celsius: dispatchedDtrIds.includes(dtr.id) ? 14.5 : dtr.delta_t_celsius,
    }));

    return [...liveTelemetry, ...delhiTelemetry];
  }, [liveTelemetry, dispatchedDtrIds]);

  const handleDispatchLineman = (dtr: DelhiTransformer) => {
    if (!dispatchedDtrIds.includes(dtr.id)) {
      setDispatchedDtrIds((prev) => [...prev, dtr.id]);
    }
    setCompanionModalDtr(dtr);

    setDispatchAlertToast(`🚨 Priority Dispatch Alert: Lineman Unit Dispatched to ${dtr.name} (${dtr.zone} Delhi)`);
    setTimeout(() => setDispatchAlertToast(null), 6000);
  };

  const handleResolveDispatch = (dtrId: number) => {
    setDispatchedDtrIds((prev) => prev.filter((id) => id !== dtrId));
    setCompanionModalDtr(null);
    setDispatchAlertToast(`✓ Maintenance Ticket Resolved: DTR Grid Health Restored.`);
    setTimeout(() => setDispatchAlertToast(null), 5000);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-100 font-sans">
      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {/* Urja Lineman Companion Phone Simulator Modal */}
      <LinemanCompanionModal
        isOpen={!!companionModalDtr}
        onClose={() => setCompanionModalDtr(null)}
        dispatchedDtr={companionModalDtr}
        onResolveDispatch={handleResolveDispatch}
      />

      {/* Header Bar */}
      <header className="flex items-center justify-between px-6 py-2.5 bg-slate-900/90 border-b border-slate-800 backdrop-blur-md shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl shadow-lg shadow-orange-500/20">
            <Zap className="w-5 h-5 text-slate-950 fill-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">
                Urja-Drishti SCADA
              </h1>
              <span className="text-[10px] bg-yellow-500/20 text-yellow-300 font-bold px-2 py-0.5 rounded-full border border-yellow-500/30">
                DELHI NCR GRID
              </span>
            </div>
            <p className="text-[11px] text-slate-400 -mt-0.5">
              Self-Powered Edge-AI Sentinel & Predictive Health Monitoring Platform
            </p>
          </div>
        </div>

        {/* Action Controls & Lineman Companion Launcher */}
        <div className="flex items-center gap-3">
          {/* Dispatch Toast Notification Banner */}
          {dispatchAlertToast && (
            <div className="hidden lg:flex items-center gap-2 bg-gradient-to-r from-red-950 to-slate-900 border border-red-500/50 text-red-300 text-xs px-3 py-1.5 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2">
              <Radio className="w-3.5 h-3.5 text-red-400 animate-pulse" />
              <span className="font-semibold">{dispatchAlertToast}</span>
            </div>
          )}

          {/* 3D Hardware Digital Twin Launcher */}
          <Link
            href="/device-3d"
            className="flex items-center gap-1.5 bg-gradient-to-r from-purple-600/30 to-pink-600/30 hover:from-purple-600/40 hover:to-pink-600/40 text-purple-200 border border-purple-500/40 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-lg hover:scale-105 active:scale-95"
            title="Open Interactive 3D Device Digital Twin & CAD Model"
          >
            <span className="text-sm">🛰️</span>
            <span>3D Device Twin</span>
          </Link>

          {/* Quick Urja Companion App Launch Button */}
          <button
            onClick={() => setCompanionModalDtr(DELHI_TRANSFORMERS[0])}
            className="flex items-center gap-1.5 bg-gradient-to-r from-cyan-600/30 to-blue-600/30 hover:from-cyan-600/40 hover:to-blue-600/40 text-cyan-300 border border-cyan-500/40 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-lg hover:scale-105 active:scale-95"
            title="Open Lineman Companion App (Built with Google AI Studio)"
          >
            <Smartphone className="w-4 h-4 text-cyan-400 animate-bounce" />
            <span>Lineman Companion App</span>
          </button>

          {/* Live Status Indicator */}
          <div
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl font-bold border ${
              connected
                ? "bg-green-500/10 text-green-400 border-green-500/30"
                : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
            }`}
          >
            <Wifi className="w-3.5 h-3.5 animate-pulse" />
            <span>Grid Stream Active</span>
          </div>

          {/* User Auth Profile / Login */}
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
              <div className="text-right">
                <div className="text-xs font-bold text-white">{user.name}</div>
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
              className="flex items-center gap-1.5 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
            >
              <User className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Grid: 12-Column Responsive SCADA Layout */}
      <div className="flex-1 grid grid-cols-12 grid-rows-6 gap-3 p-3 min-h-0 overflow-hidden">
        {/* Feeder GIS Map (Delhi NCR Pinned Grid) — Left Column */}
        <div className="col-span-12 lg:col-span-5 row-span-4 min-h-[340px]">
          <FeederMap
            onSelectTransformer={(dtr) => router.push(`/transformer/${dtr.device_id}`)}
            onDispatchLineman={handleDispatchLineman}
            dispatchedDtrIds={dispatchedDtrIds}
          />
        </div>

        {/* Spectral Diagnostics — Top Right */}
        <div className="col-span-12 lg:col-span-7 row-span-3 min-h-[260px]">
          <SpectralDiagnosticsPanel telemetry={combinedTelemetry} />
        </div>

        {/* Lineman Dispatch Queue & Triage — Bottom Right */}
        <div className="col-span-12 lg:col-span-7 row-span-3 min-h-[260px]">
          <DispatchPanel
            delhiTransformers={DELHI_TRANSFORMERS}
            onOpenCompanionModal={handleDispatchLineman}
            dispatchedDtrIds={dispatchedDtrIds}
          />
        </div>

        {/* Live Telemetry Stream — Bottom Left */}
        <div className="col-span-12 lg:col-span-5 row-span-2 min-h-[180px]">
          <TelemetryTable telemetry={combinedTelemetry} />
        </div>
      </div>
    </div>
  );
}
