import Link from "next/link";
import { Telemetry } from "@urja-drishti/shared-types";

interface TelemetryTableProps {
  telemetry: Telemetry[];
}

function getRowColor(thi: number): string {
  if (thi < 45) return "bg-red-500/10";
  if (thi < 70) return "bg-yellow-500/5";
  return "";
}

export default function TelemetryTable({ telemetry }: TelemetryTableProps) {
  return (
    <div className="bg-slate-800/80 backdrop-blur rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold text-slate-100">Live Telemetry Stream</h2>
        <span className="text-xs text-slate-400">{telemetry.length} records buffered</span>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 rounded-lg border border-slate-700">
        <table className="w-full text-sm text-left text-slate-300">
          <thead className="text-[11px] text-slate-400 uppercase bg-slate-900/60 sticky top-0 z-10">
            <tr>
              <th className="px-4 py-2.5">Device ID</th>
              <th className="px-4 py-2.5">THI</th>
              <th className="px-4 py-2.5">Fault</th>
              <th className="px-4 py-2.5">Confidence</th>
              <th className="px-4 py-2.5">ΔT (°C)</th>
              <th className="px-4 py-2.5">H3</th>
              <th className="px-4 py-2.5">H5</th>
            </tr>
          </thead>
          <tbody>
            {telemetry.slice(0, 100).map((t, i) => (
              <tr
                key={i}
                className={`border-b border-slate-700/50 transition-colors hover:bg-slate-700/30 ${getRowColor(t.thi_score)}`}
              >
                <td className="px-4 py-2 font-mono text-xs text-cyan-300">
                  <Link
                    href={`/transformer/${t.device_id}`}
                    className="hover:underline text-cyan-400 font-semibold"
                  >
                    DTR-{t.device_id.toString(16).toUpperCase().padStart(4, "0")}
                  </Link>
                </td>
                <td className="px-4 py-2">
                  <span className={`font-semibold ${t.thi_score >= 85 ? "text-green-400" : t.thi_score >= 70 ? "text-yellow-400" : t.thi_score >= 45 ? "text-orange-400" : "text-red-400"}`}>
                    {t.thi_score}%
                  </span>
                </td>
                <td className="px-4 py-2 font-mono text-xs">
                  0x{t.fault_code.toString(16).toUpperCase().padStart(2, "0")}
                </td>
                <td className="px-4 py-2">{t.confidence}%</td>
                <td className="px-4 py-2">
                  <span className={t.delta_t_celsius > 25 ? "text-red-400 font-semibold" : ""}>
                    {t.delta_t_celsius.toFixed(1)}
                  </span>
                </td>
                <td className="px-4 py-2">{t.h3_ratio.toFixed(3)}</td>
                <td className="px-4 py-2">{t.h5_ratio.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
