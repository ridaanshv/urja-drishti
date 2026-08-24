import { Telemetry, DispatchTicket } from "@urja-drishti/shared-types";
import crypto from "crypto";

export function evaluateDispatchRules(telemetry: Telemetry, transformerId: number): DispatchTicket | null {
  const { thi_score, fault_code, delta_t_celsius } = telemetry;
  
  if (fault_code === 0x0F) {
    return {
      id: crypto.randomUUID(),
      transformer_id: transformerId,
      status: "PENDING",
      priority: "CRITICAL",
      description: "GRID_POWER_COLLAPSE: Instant Grid Collapse outage alert",
      created_at: new Date()
    };
  }

  if (thi_score < 45 || fault_code === 0x03) {
    return {
      id: crypto.randomUUID(),
      transformer_id: transformerId,
      status: "PENDING",
      priority: "CRITICAL",
      description: "Immediate load isolation",
      created_at: new Date()
    };
  }

  if (delta_t_celsius > 25 || fault_code === 0x02) {
    return {
      id: crypto.randomUUID(),
      transformer_id: transformerId,
      status: "PENDING",
      priority: "RED",
      description: "Inspect phase balance and unsanctioned taps",
      created_at: new Date()
    };
  }

  if (thi_score < 70 || fault_code === 0x01) {
    return {
      id: crypto.randomUUID(),
      transformer_id: transformerId,
      status: "PENDING",
      priority: "AMBER",
      description: "Check tank clamping bolts and bushings",
      created_at: new Date()
    };
  }

  return null;
}
