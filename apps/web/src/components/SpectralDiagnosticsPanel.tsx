"use client";

import { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";
import { Telemetry } from "@urja-drishti/shared-types";

interface SpectralPanelProps {
  telemetry: Telemetry[];
}

export default function SpectralDiagnosticsPanel({ telemetry }: SpectralPanelProps) {
  const chartData = useMemo(() => {
    // Show the last 50 data points, reversed so newest is on the right
    return telemetry
      .slice(0, 50)
      .reverse()
      .map((t, i) => ({
        index: i,
        label: `T-${50 - i}`,
        h3: t.h3_ratio,
        h5: t.h5_ratio,
        thi: t.thi_score,
        deltaT: t.delta_t_celsius,
      }));
  }, [telemetry]);

  const latestTHI = telemetry[0]?.thi_score ?? 0;
  const latestDeltaT = telemetry[0]?.delta_t_celsius ?? 0;
  const latestH3 = telemetry[0]?.h3_ratio ?? 0;
  const latestH5 = telemetry[0]?.h5_ratio ?? 0;

  return (
    <div className="bg-slate-800/80 backdrop-blur rounded-xl p-5 flex flex-col h-full">
      <h2 className="text-lg font-semibold text-slate-100 mb-3">
        Spectral Diagnostics — FFT Harmonic Ratios
      </h2>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <KPICard
          label="THI Score"
          value={`${latestTHI}%`}
          color={latestTHI >= 85 ? "text-green-400" : latestTHI >= 70 ? "text-yellow-400" : "text-red-400"}
        />
        <KPICard label="ΔT" value={`${latestDeltaT.toFixed(1)}°C`} color="text-orange-400" />
        <KPICard label="H3 Ratio" value={latestH3.toFixed(3)} color="text-cyan-400" />
        <KPICard label="H5 Ratio" value={latestH5.toFixed(3)} color="text-purple-400" />
      </div>

      {/* Recharts Area Chart */}
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <defs>
              <linearGradient id="gradH3" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradH5" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="label" stroke="#64748b" tick={{ fontSize: 10 }} />
            <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={[0, "auto"]} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#1e293b",
                border: "1px solid #475569",
                borderRadius: "8px",
                color: "#e2e8f0",
              }}
            />
            <Legend wrapperStyle={{ color: "#94a3b8", fontSize: 12 }} />
            <ReferenceLine y={0.4} stroke="#ef4444" strokeDasharray="5 5" label={{ value: "H3 Threshold", fill: "#ef4444", fontSize: 10 }} />
            <Area
              type="monotone"
              dataKey="h3"
              name="H3 (300Hz)"
              stroke="#06b6d4"
              fillOpacity={1}
              fill="url(#gradH3)"
              strokeWidth={2}
              dot={false}
              animationDuration={300}
            />
            <Area
              type="monotone"
              dataKey="h5"
              name="H5 (500Hz)"
              stroke="#a855f7"
              fillOpacity={1}
              fill="url(#gradH5)"
              strokeWidth={2}
              dot={false}
              animationDuration={300}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function KPICard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-slate-700/60 rounded-lg p-3 text-center">
      <div className="text-xs text-slate-400 uppercase tracking-wider">{label}</div>
      <div className={`text-xl font-bold mt-1 ${color}`}>{value}</div>
    </div>
  );
}
