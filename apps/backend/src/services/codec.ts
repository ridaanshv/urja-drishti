import { Telemetry } from "@urja-drishti/shared-types";

// CRC16-CCITT polynomial 0x1021
export function calculateCRC16(buffer: Buffer, length: number): number {
  let crc = 0xFFFF;
  for (let i = 0; i < length; i++) {
    crc ^= buffer[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) > 0) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
    }
  }
  return crc & 0xFFFF;
}

export function decodePayload(hexString: string): Omit<Telemetry, "time"> {
  const buffer = Buffer.from(hexString, "hex");
  if (buffer.length !== 12) {
    throw new Error(`Invalid payload length: expected 12 bytes, got ${buffer.length}`);
  }

  const crcReceived = buffer.readUInt16BE(10);
  const crcCalculated = calculateCRC16(buffer, 10);
  if (crcReceived !== crcCalculated) {
    throw new Error(`CRC check failed. Expected ${crcCalculated.toString(16)}, got ${crcReceived.toString(16)}`);
  }

  const device_id = buffer.readUInt16BE(0);
  const thi_score = buffer.readUInt8(2);
  
  const byte3 = buffer.readUInt8(3);
  const fault_code = (byte3 >> 4) & 0x0F;
  // Nibble 3:0 scaled from 0-15 to 0-100%
  const confidenceRaw = byte3 & 0x0F;
  const confidence = Math.round((confidenceRaw / 15.0) * 100.0);

  const h3_raw = buffer.readUInt16BE(4);
  const h3_ratio = h3_raw / 1000.0;

  const h5_raw = buffer.readUInt16BE(6);
  const h5_ratio = h5_raw / 1000.0;

  const dt_raw = buffer.readInt16BE(8); // Can be negative, use Int16
  const delta_t_celsius = dt_raw / 10.0;

  return {
    device_id,
    thi_score,
    fault_code,
    confidence,
    h3_ratio,
    h5_ratio,
    delta_t_celsius,
  };
}
