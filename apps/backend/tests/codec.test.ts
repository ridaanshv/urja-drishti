import { decodePayload, calculateCRC16 } from "../src/services/codec";

describe("Codec", () => {
  it("should decode a valid payload correctly", () => {
    const buffer = Buffer.alloc(12);
    buffer.writeUInt16BE(1234, 0); // device_id
    buffer.writeUInt8(85, 2); // thi_score (85%)
    // fault = 0x01, confidence = 15 (100%)
    buffer.writeUInt8((0x01 << 4) | 0x0F, 3);
    buffer.writeUInt16BE(350, 4); // h3_ratio = 0.35
    buffer.writeUInt16BE(550, 6); // h5_ratio = 0.55
    buffer.writeInt16BE(265, 8); // delta_t = 26.5 C

    const crc = calculateCRC16(buffer, 10);
    buffer.writeUInt16BE(crc, 10); // crc16

    const hexPayload = buffer.toString("hex");
    const decoded = decodePayload(hexPayload);

    expect(decoded.device_id).toBe(1234);
    expect(decoded.thi_score).toBe(85);
    expect(decoded.fault_code).toBe(1);
    expect(decoded.confidence).toBe(100);
    expect(decoded.h3_ratio).toBe(0.35);
    expect(decoded.h5_ratio).toBe(0.55);
    expect(decoded.delta_t_celsius).toBe(26.5);
  });

  it("should reject invalid CRC", () => {
    const buffer = Buffer.alloc(12);
    buffer.writeUInt16BE(1234, 0); 
    buffer.writeUInt16BE(0xDEAD, 10); // Wrong CRC
    
    expect(() => decodePayload(buffer.toString("hex"))).toThrow(/CRC check failed/);
  });
});
