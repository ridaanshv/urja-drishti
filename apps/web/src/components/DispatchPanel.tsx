"use client";

import { DispatchTicket } from "@urja-drishti/shared-types";
import { AlertTriangle, CheckCircle, Clock, Truck } from "lucide-react";

interface DispatchPanelProps {
  tickets: DispatchTicket[];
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

function getStatusIcon(status: string) {
  switch (status) {
    case "PENDING":
      return <Clock className="w-3.5 h-3.5 text-yellow-400" />;
    case "DISPATCHED":
      return <Truck className="w-3.5 h-3.5 text-blue-400" />;
    case "RESOLVED":
      return <CheckCircle className="w-3.5 h-3.5 text-green-400" />;
    default:
      return null;
  }
}

export default function DispatchPanel({ tickets }: DispatchPanelProps) {
  const activeTickets = tickets.filter((t) => t.status !== "RESOLVED");
  const criticalCount = activeTickets.filter((t) => t.priority === "CRITICAL").length;

  return (
    <div className="bg-slate-800/80 backdrop-blur rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
          <AlertTriangle className="text-red-400 w-5 h-5" />
          Dispatch Queue
        </h2>
        <div className="flex items-center gap-2">
          {criticalCount > 0 && (
            <span className="px-2 py-0.5 text-xs font-bold bg-red-500 text-white rounded-full animate-pulse">
              {criticalCount} CRITICAL
            </span>
          )}
          <span className="px-2 py-0.5 text-xs font-medium bg-slate-600 text-slate-200 rounded-full">
            {activeTickets.length} active
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
        {activeTickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500">
            <CheckCircle className="w-12 h-12 mb-2" />
            <p className="text-sm">All clear — no active dispatch tickets.</p>
          </div>
        ) : (
          activeTickets.map((ticket) => {
            const styles = getPriorityStyles(ticket.priority);
            return (
              <div
                key={ticket.id}
                className={`p-3 rounded-lg border-l-4 ${styles.border} ${styles.bg} transition-all duration-300 hover:scale-[1.01]`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    {styles.icon}
                    <span className="font-semibold text-sm text-slate-100">
                      Transformer #{ticket.transformer_id}
                    </span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${styles.badge}`}>
                    {ticket.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mb-1.5">{ticket.description}</p>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  {getStatusIcon(ticket.status)}
                  <span className="uppercase tracking-wider">{ticket.status}</span>
                  <span className="mx-1">•</span>
                  <span>{new Date(ticket.created_at).toLocaleTimeString()}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
