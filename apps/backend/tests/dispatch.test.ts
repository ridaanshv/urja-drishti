import { evaluateDispatchRules } from "../src/services/dispatch";
import { Telemetry } from "@urja-drishti/shared-types";

function makeTelemetry(overrides: Partial<Telemetry> = {}): Telemetry {
  return {
    time: new Date(),
    device_id: 1234,
    thi_score: 85,
    fault_code: 0x00,
    confidence: 95,
    h3_ratio: 0.2,
    h5_ratio: 0.15,
    delta_t_celsius: 18.0,
    ...overrides,
  };
}

describe("Dispatch Rules Engine", () => {
  const transformerId = 1;

  it("should return null for healthy transformer", () => {
    const result = evaluateDispatchRules(makeTelemetry(), transformerId);
    expect(result).toBeNull();
  });

  it("should generate AMBER ticket when THI < 70", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ thi_score: 65 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("AMBER");
    expect(result!.status).toBe("PENDING");
  });

  it("should generate AMBER ticket for fault code 0x01", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ fault_code: 0x01 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("AMBER");
  });

  it("should generate RED ticket when ΔT > 25°C", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ delta_t_celsius: 28.5 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("RED");
    expect(result!.description).toContain("phase balance");
  });

  it("should generate RED ticket for fault code 0x02", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ fault_code: 0x02 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("RED");
  });

  it("should generate CRITICAL ticket when THI < 45", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ thi_score: 30 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("CRITICAL");
    expect(result!.description).toContain("load isolation");
  });

  it("should generate CRITICAL ticket for fault code 0x03", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ fault_code: 0x03 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("CRITICAL");
  });

  it("should generate CRITICAL GRID_COLLAPSE for fault code 0x0F", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ fault_code: 0x0F }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("CRITICAL");
    expect(result!.description).toContain("GRID_POWER_COLLAPSE");
  });

  it("should prioritize higher severity (CRITICAL over RED)", () => {
    // Both ΔT > 25 (RED) and THI < 45 (CRITICAL) — CRITICAL should win
    const result = evaluateDispatchRules(
      makeTelemetry({ thi_score: 30, delta_t_celsius: 30 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.priority).toBe("CRITICAL");
  });

  it("should include transformer_id in the ticket", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ thi_score: 60 }),
      42
    );
    expect(result).not.toBeNull();
    expect(result!.transformer_id).toBe(42);
  });

  it("should generate valid UUID for ticket id", () => {
    const result = evaluateDispatchRules(
      makeTelemetry({ thi_score: 60 }),
      transformerId
    );
    expect(result).not.toBeNull();
    expect(result!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});
