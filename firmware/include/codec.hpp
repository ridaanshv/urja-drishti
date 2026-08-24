#pragma once
#include <stdint.h>
#include <stddef.h>

// ============================================================
// 12-Byte Payload Codec
// Encodes telemetry into the Urja-Drishti binary protocol
// and computes CRC16-CCITT for integrity verification
// ============================================================

/// Encode telemetry data into a 12-byte big-endian payload
/// with CRC16-CCITT appended at bytes 10-11
///
/// Payload layout:
///   [0-1]  device_id     (uint16 BE)
///   [2]    thi_score     (uint8, 0-100)
///   [3]    fault[7:4] | confidence[3:0] (nibbles)
///   [4-5]  h3_ratio×1000 (uint16 BE)
///   [6-7]  h5_ratio×1000 (uint16 BE)
///   [8-9]  delta_t×10    (int16 BE)
///   [10-11] CRC16-CCITT  (uint16 BE)
///
/// @param device_id   16-bit device identifier
/// @param thi         Transformer Health Index (0-100)
/// @param fault       Fault code (0x00-0x0F)
/// @param conf        Confidence (0-15, scaled to 0-100% by backend)
/// @param h3          H3/H1 harmonic ratio (float, e.g. 0.35)
/// @param h5          H5/H1 harmonic ratio (float, e.g. 0.55)
/// @param dt          Temperature delta in Celsius (float)
/// @param out_buffer  Output buffer (must be at least 12 bytes)
void encode_telemetry(
    uint16_t device_id,
    uint8_t thi,
    uint8_t fault,
    uint8_t conf,
    float h3,
    float h5,
    float dt,
    uint8_t* out_buffer
);
