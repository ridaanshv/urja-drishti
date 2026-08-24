#pragma once
#include <stdint.h>
#include "config.h"

// ============================================================
// LoRaWAN Transmission Module (LMIC)
// Encodes and transmits the 12-byte payload via OTAA
// on Indian ISM band (IN865)
// ============================================================

/// Initialize LMIC stack and join via OTAA
void lorawan_init();

/// Queue a 12-byte payload for transmission
/// @param payload  Pointer to PAYLOAD_SIZE bytes
/// @return true if queued successfully
bool lorawan_send(const uint8_t* payload);

/// Must be called in loop() to service the LMIC state machine
void lorawan_loop();

/// Check if the radio is currently transmitting
bool lorawan_is_busy();
