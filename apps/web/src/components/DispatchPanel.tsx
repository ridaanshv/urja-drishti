"use client";

import { DispatchTicket } from "@urja-drishti/shared-types";
import { AlertTriangle, CheckCircle, Clock, Truck, Zap, Smartphone, Radio } from "lucide-react";
import { DelhiTransformer } from "../data/delhiTransformers";

interface DispatchPanelProps {
  tickets?: DispatchTicket[];
  delhiTransformers?: DelhiTransformer[];
  onOpenCompanionModal?: (dtr: DelhiTransformer) => void;
  dispatchedDtrIds?: number[];
}

function getPriorityStyles(priority: string) {
  switch (priority) {
    case "CRITICAL":
      return {
        border: "border-red-500",
        bg: "bg-red-500/10",
        badge: "bg-red-500 text-white",
        icon: <AlertTriangle className="w-4 h-4 text-red-400" />,
      };
    case "RED":
    case "WARNING":
      return {
        border: "border-orange-500",
        bg: "bg-orange-500/10",
        badge: "bg-orange-500 text-white",
        icon: <AlertTriangle className="w-4 h-4 text-orange-400" />,
      };
    case "AMBER":
      return {
        border: "border-yellow-500",
        bg: "bg-yellow-500/10",
        badge: "bg-yellow-500 text-black",
        icon: <Clock className="w-4 h-4 text-yellow-400" />,
      };
    default:
      return {
        border: "border-slate-600",
        bg: "bg-slate-700",
        badge: "bg-slate-500 text-white",
        icon: <CheckCircle className="w-4 h-4 text-slate-400" />,
      };
  }
}

export default function DispatchPanel({
  delhiTransformers = [],
  onOpenCompanionModal,
  dispatchedDtrIds = [],
}: DispatchPanelProps) {
  // Filter for transformers that need dispatch or are dispatched
  const activeAlerts = delhiTransformers.filter(
    (d) => d.thi_score < 75 || dispatchedDtrIds.includes(d.id)
  );

  const criticalCount = activeAlerts.filter(
    (d) => d.thi_score < 45 && !dispatchedDtrIds.includes(d.id)
  ).length;

  const dispatchedCount = activeAlerts.filter((d) =>
    dispatchedDtrIds.includes(d.id)
  ).length;

  return (
    <div className="bg-slate-800/80 backdrop-blur rounded-xl p-5 flex flex-col h-full border border-slate-700/50">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-red-500/10 border border-red-500/30 rounded-lg">
            <AlertTriangle className="text-red-400 w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100 leading-tight">
              Lineman Dispatch & Triage
            </h2>
            <span className="text-[10px] text-slate-400">Delhi Discom Field Ops</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {criticalCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] font-bold bg-red-500 text-white rounded-full animate-pulse">
              {criticalCount} Critical
            </span>
          )}
          {dispatchedCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 rounded-full">
              {dispatchedCount} Dispatched
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 min-h-0 pr-1">
        {activeAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 p-4">
            <CheckCircle className="w-10 h-10 mb-2 text-green-500/40" />
            <p className="text-xs">All Delhi transformers operating normally.</p>
          </div>
        ) : (
          activeAlerts.map((dtr) => {
            const isDispatched = dispatchedDtrIds.includes(dtr.id);
            const priority = dtr.thi_score < 45 ? "CRITICAL" : dtr.thi_score < 70 ? "RED" : "AMBER";
            const styles = getPriorityStyles(priority);

            return (
              <div
                key={dtr.id}
                className={`p-3 rounded-xl border-l-4 ${styles.border} ${
                  isDispatched ? "bg-cyan-950/20 border-cyan-500" : styles.bg
                } transition-all duration-200 hover:border-slate-500 border border-slate-700/40`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    {styles.icon}
                    <span className="font-bold text-xs text-white truncate max-w-[180px]">
                      {dtr.name}
                    </span>
                  </div>

                  {isDispatched ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1">
                      <Radio className="w-2.5 h-2.5 animate-spin" />
                      DISPATCHED
                    </span>
                  ) : (
                    <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${styles.badge}`}>
                      {priority}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-300 line-clamp-1 mb-2">
                  {dtr.fault_label} (THI: {dtr.thi_score}%, ΔT: {dtr.delta_t_celsius.toFixed(1)}°C)
                </p>

                <div className="flex items-center justify-between pt-1 border-t border-slate-700/40 text-[10px]">
                  <div className="text-slate-400">
                    <span className="text-slate-300 font-semibold">{dtr.zone} Delhi</span> • {dtr.discom}
                  </div>

                  <button
                    onClick={() => {
                      if (onOpenCompanionModal) onOpenCompanionModal(dtr);
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all ${
                      isDispatched
                        ? "bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40"
                        : "bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-900/40"
                    }`}
                  >
                    {isDispatched ? (
                      <>
                        <Smartphone className="w-3 h-3 text-cyan-400" />
                        Urja Companion App
                      </>
                    ) : (
                      <>
                        <Zap className="w-3 h-3 text-yellow-300" />
                        Dispatch Lineman
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
