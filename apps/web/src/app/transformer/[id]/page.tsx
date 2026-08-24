"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  LineChart, Line, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ReferenceLine,
} from "recharts";
import { ArrowLeft, Activity, Thermometer, AlertTriangle, Clock, CheckCircle } from "lucide-react";

import { DELHI_TRANSFORMERS } from "@/data/delhiTransformers";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

interface TransformerData {
  transformer: {
    id: number;
    device_id: number;
    name?: string;
    rating_kva: number;
    qr_key: string;
    latitude: number;
    longitude: number;
  };
  telemetry: Array<{
    time: string;
    thi_score: number;
    fault_code: number;
    confidence: number;
    h3_ratio: number;
    h5_ratio: number;
    delta_t_celsius: number;
  }>;
  tickets: Array<{
    id: string;
    status: string;
    priority: string;
    description: string;
    created_at: string;
    resolved_at: string | null;
  }>;
}

function getHealthColor(thi: number): string {
  if (thi >= 85) return "#22c55e";
  if (thi >= 70) return "#eab308";
  if (thi >= 45) return "#f97316";
  return "#ef4444";
}

export default function TransformerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [data, setData] = useState<TransformerData | null>(null);
  const [loading, setLoading] = useState(true);

  const id = params?.id as string;

  useEffect(() => {
    if (!id) return;

    // Check if ID matches a Delhi transformer
    const numericId = parseInt(id);
    const delhiMatch = DELHI_TRANSFORMERS.find(
      (d) => d.id === numericId || d.device_id === numericId
    );

    fetch(`${API_URL}/api/transformers/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not in DB");
        return res.json();
      })
      .then(setData)
      .catch(() => {
        if (delhiMatch) {
          // Generate 24-hour historical synthetic trend for Delhi DTR
          const historicalTelemetry = Array.from({ length: 24 }).map((_, idx) => {
            const time = new Date(Date.now() - (23 - idx) * 3600000).toISOString();
            const noise = (Math.random() - 0.5) * 4;
            return {
              time,
              thi_score: Math.max(10, Math.min(100, Math.round(delhiMatch.thi_score + noise))),
              fault_code: delhiMatch.fault_code,
              confidence: delhiMatch.confidence,
              h3_ratio: Math.max(0.05, delhiMatch.h3_ratio + (Math.random() - 0.5) * 0.05),
              h5_ratio: Math.max(0.05, delhiMatch.h5_ratio + (Math.random() - 0.5) * 0.05),
              delta_t_celsius: Math.max(5, delhiMatch.delta_t_celsius + (Math.random() - 0.5) * 2),
            };
          });

          setData({
            transformer: {
              id: delhiMatch.id,
              device_id: delhiMatch.device_id,
              name: delhiMatch.name,
              rating_kva: delhiMatch.rating_kva,
              qr_key: delhiMatch.qr_key,
              latitude: delhiMatch.latitude,
              longitude: delhiMatch.longitude,
            },
            telemetry: historicalTelemetry,
            tickets:
              delhiMatch.thi_score < 75
                ? [
                    {
                      id: "TKT-DELHI-001",
                      status: "DISPATCHED",
                      priority: delhiMatch.thi_score < 45 ? "CRITICAL" : "AMBER",
                      description: `${delhiMatch.fault_label} — ${delhiMatch.sop_action}`,
                      created_at: new Date(Date.now() - 3600000).toISOString(),
                      resolved_at: null,
                    },
                  ]
                : [],
          });
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.telemetry
      .slice(0, 100)
      .reverse()
      .map((t, i) => ({
        index: i,
        time: new Date(t.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        thi: t.thi_score,
        h3: t.h3_ratio,
        h5: t.h5_ratio,
        deltaT: t.delta_t_celsius,
        fault: t.fault_code,
      }));
  }, [data]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-950 text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-950 text-slate-400">
        <p>Transformer not found</p>
        <button onClick={() => router.back()} className="mt-4 text-cyan-400 underline">Go back</button>
      </div>
    );
  }

  const { transformer, telemetry, tickets } = data;
  const latest = telemetry[0];
  const deviceHex = transformer.device_id.toString(16).toUpperCase().padStart(4, "0");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="bg-slate-900/80 border-b border-slate-800 px-6 py-4 sticky top-0 z-20 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => router.back()} className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold">DTR-{deviceHex}</h1>
            <p className="text-xs text-slate-400">{transformer.rating_kva} kVA • QR: {transformer.qr_key}</p>
          </div>
          {latest && (
            <div className="ml-auto flex items-center gap-3">
              <div className={`px-3 py-1.5 rounded-full text-sm font-bold`} style={{ backgroundColor: getHealthColor(latest.thi_score) + "20", color: getHealthColor(latest.thi_score) }}>
                THI {latest.thi_score}%
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* KPI Row */}
        {latest && (
          <div className="grid grid-cols-5 gap-4">
            <KPI icon={<Activity className="w-4 h-4" />} label="THI Score" value={`${latest.thi_score}%`} color={getHealthColor(latest.thi_score)} />
            <KPI icon={<Thermometer className="w-4 h-4" />} label="ΔT" value={`${latest.delta_t_celsius.toFixed(1)}°C`} color={latest.delta_t_celsius > 25 ? "#ef4444" : "#f97316"} />
            <KPI label="H3 Ratio" value={latest.h3_ratio.toFixed(3)} color="#06b6d4" />
            <KPI label="H5 Ratio" value={latest.h5_ratio.toFixed(3)} color="#a855f7" />
            <KPI label="Fault Code" value={`0x${latest.fault_code.toString(16).toUpperCase().padStart(2, "0")}`} color={latest.fault_code > 0 ? "#ef4444" : "#22c55e"} />
          </div>
        )}

        {/* THI Trend */}
        <div className="bg-slate-800/80 rounded-xl p-5">
          <h2 className="text-lg font-semibold mb-4">THI Score Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #475569", borderRadius: "8px", color: "#e2e8f0" }} />
                <ReferenceLine y={70} stroke="#eab308" strokeDasharray="5 5" label={{ value: "AMBER", fill: "#eab308", fontSize: 10 }} />
                <ReferenceLine y={45} stroke="#ef4444" strokeDasharray="5 5" label={{ value: "CRITICAL", fill: "#ef4444", fontSize: 10 }} />
                <Line type="monotone" dataKey="thi" name="THI Score" stroke="#22c55e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Harmonic Ratios + Temperature */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-800/80 rounded-xl p-5">
            <h2 className="text-lg font-semibold mb-4">Harmonic Ratios (H3/H5)</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="detailGradH3" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="detailGradH5" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #475569", borderRadius: "8px", color: "#e2e8f0" }} />
                  <Legend />
                  <Area type="monotone" dataKey="h3" name="H3 (300Hz)" stroke="#06b6d4" fill="url(#detailGradH3)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="h5" name="H5 (500Hz)" stroke="#a855f7" fill="url(#detailGradH5)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-800/80 rounded-xl p-5">
            <h2 className="text-lg font-semibold mb-4">Temperature Delta</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} unit="°C" />
                  <Tooltip contentStyle={{ backgroundColor: "#1e293b", border: "1px solid #475569", borderRadius: "8px", color: "#e2e8f0" }} />
                  <ReferenceLine y={25} stroke="#ef4444" strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="deltaT" name="ΔT (°C)" stroke="#f97316" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Maintenance Log */}
        <div className="bg-slate-800/80 rounded-xl p-5">
          <h2 className="text-lg font-semibold mb-4">
            <AlertTriangle className="w-5 h-5 inline mr-2 text-red-400" />
            Maintenance Log ({tickets.length} tickets)
          </h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {tickets.length === 0 ? (
              <p className="text-slate-500 text-sm">No maintenance tickets for this transformer.</p>
            ) : (
              tickets.map(ticket => (
                <div key={ticket.id} className="flex items-center gap-3 p-3 bg-slate-700/40 rounded-lg">
                  {ticket.status === "RESOLVED" ? (
                    <CheckCircle className="w-4 h-4 text-green-400 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 truncate">{ticket.description}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(ticket.created_at).toLocaleDateString()} • {ticket.status}
                    </p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    ticket.priority === "CRITICAL" ? "bg-red-500 text-white" :
                    ticket.priority === "RED" ? "bg-orange-500 text-white" :
                    "bg-yellow-500 text-black"
                  }`}>
                    {ticket.priority}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function KPI({ icon, label, value, color }: { icon?: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="bg-slate-800/80 rounded-xl p-4 text-center">
      <div className="text-xs text-slate-400 uppercase tracking-wider flex items-center justify-center gap-1.5">
        {icon}
        {label}
      </div>
      <div className="text-2xl font-bold mt-1" style={{ color }}>{value}</div>
    </div>
  );
}
