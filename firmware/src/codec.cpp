#include "codec.hpp"
#include "config.h"
#include <string.h>

// CRC16-CCITT (polynomial 0x1021, init 0xFFFF)
static uint16_t crc16_ccitt(const uint8_t* data, size_t len) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < len; i++) {
        crc ^= ((uint16_t)data[i]) << 8;
        for (int j = 0; j < 8; j++) {
            if (crc & 0x8000) {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc = crc << 1;
            }
        }
    }
    return crc & 0xFFFF;
}

// Big-endian write helpers
static void write_u16be(uint8_t* buf, uint16_t val) {
    buf[0] = (val >> 8) & 0xFF;
    buf[1] = val & 0xFF;
}

static void write_i16be(uint8_t* buf, int16_t val) {
    buf[0] = (val >> 8) & 0xFF;
    buf[1] = val & 0xFF;
}

void encode_telemetry(
    uint16_t device_id,
    uint8_t thi,
    uint8_t fault,
    uint8_t conf,    // 0-15 scaled
    float h3,
    float h5,
    float dt,
    uint8_t* out_buffer
) {
    memset(out_buffer, 0, PAYLOAD_SIZE);

    // Bytes 0-1: Device ID (uint16 big-endian)
    write_u16be(&out_buffer[0], device_id);

    // Byte 2: THI score (0-100)
    out_buffer[2] = thi;

    // Byte 3: fault_code[7:4] | confidence[3:0]
    out_buffer[3] = ((fault & 0x0F) << 4) | (conf & 0x0F);

    // Bytes 4-5: H3 ratio × 1000 (uint16 big-endian)
    uint16_t h3_val = (uint16_t)(h3 * 1000.0f);
    write_u16be(&out_buffer[4], h3_val);

    // Bytes 6-7: H5 ratio × 1000 (uint16 big-endian)
    uint16_t h5_val = (uint16_t)(h5 * 1000.0f);
    write_u16be(&out_buffer[6], h5_val);

    // Bytes 8-9: ΔT × 10 (int16 big-endian, allows negative)
    int16_t dt_val = (int16_t)(dt * 10.0f);
    write_i16be(&out_buffer[8], dt_val);

    // Bytes 10-11: CRC16-CCITT over bytes 0-9
    uint16_t crc = crc16_ccitt(out_buffer, 10);
    write_u16be(&out_buffer[10], crc);
}
