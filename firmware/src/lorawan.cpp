#include "lorawan.h"
#include "config.h"
#include <lmic.h>
#include <hal/hal.h>
#include <esp_log.h>

static const char* TAG = "LORAWAN";

// ============================================================
// OTAA Credentials — Replace with your device's actual keys
// from your ChirpStack / TTN console
// ============================================================
// little-endian format (lsb)
static const u1_t PROGMEM APPEUI[8] = { 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00 };
void os_getArtEui(u1_t* buf) { memcpy_P(buf, APPEUI, 8); }

// little-endian format (lsb)
static const u1_t PROGMEM DEVEUI[8] = { 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00 };
void os_getDevEui(u1_t* buf) { memcpy_P(buf, DEVEUI, 8); }

// big-endian format (msb)
static const u1_t PROGMEM APPKEY[16] = {
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
};
void os_getDevKey(u1_t* buf) { memcpy_P(buf, APPKEY, 16); }

// LMIC pin mapping for ESP32-S3
const lmic_pinmap lmic_pins = {
    .nss  = LORA_NSS_PIN,
    .rxtx = LMIC_UNUSED_PIN,
    .rst  = LORA_RST_PIN,
    .dio  = { LORA_DIO0_PIN, LORA_DIO1_PIN, LMIC_UNUSED_PIN },
};

static bool tx_complete = true;

// LMIC event callback
void onEvent(ev_t ev) {
    switch (ev) {
        case EV_JOINING:
            ESP_LOGI(TAG, "OTAA Joining...");
            break;
        case EV_JOINED:
            ESP_LOGI(TAG, "OTAA Joined!");
            // Disable link check validation for IN865
            LMIC_setLinkCheckMode(0);
            break;
        case EV_JOIN_FAILED:
            ESP_LOGE(TAG, "OTAA Join FAILED");
            break;
        case EV_TXCOMPLETE:
            ESP_LOGI(TAG, "TX Complete");
            if (LMIC.txrxFlags & TXRX_ACK) {
                ESP_LOGI(TAG, "Received ACK");
            }
            if (LMIC.dataLen) {
                ESP_LOGI(TAG, "Received %d bytes downlink", LMIC.dataLen);
            }
            tx_complete = true;
            break;
        case EV_TXSTART:
            ESP_LOGD(TAG, "TX Start");
            break;
        default:
            ESP_LOGD(TAG, "LMIC event: %d", (int)ev);
            break;
    }
}

void lorawan_init() {
    os_init();
    LMIC_reset();

    // IN865 specific: set up channels for Indian ISM band
    // ChirpStack default channels for IN865:
    // 865.0625, 865.4025, 865.985 MHz
    LMIC_setupChannel(0, 865062500, DR_RANGE_MAP(DR_SF12, DR_SF7), BAND_CENTI);
    LMIC_setupChannel(1, 865402500, DR_RANGE_MAP(DR_SF12, DR_SF7), BAND_CENTI);
    LMIC_setupChannel(2, 865985000, DR_RANGE_MAP(DR_SF12, DR_SF7), BAND_CENTI);

    // Use SF7 for maximum data rate (our payload is only 12 bytes)
    LMIC_setDrTxpow(DR_SF7, 14);

    // Start OTAA join
    LMIC_startJoining();

    ESP_LOGI(TAG, "LoRaWAN LMIC initialized on IN865 band");
}

bool lorawan_send(const uint8_t* payload) {
    if (!tx_complete) {
        ESP_LOGW(TAG, "Previous TX still in progress, skipping");
        return false;
    }

    // Queue on port 1 (unconfirmed)
    LMIC_setTxData2(1, (uint8_t*)payload, PAYLOAD_SIZE, 0);
    tx_complete = false;

    ESP_LOGI(TAG, "Payload queued for transmission (%d bytes)", PAYLOAD_SIZE);
    return true;
}

void lorawan_loop() {
    os_runloop_once();
}

bool lorawan_is_busy() {
    return !tx_complete;
}
