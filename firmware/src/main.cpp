#include <Arduino.h>
#include <esp_log.h>
#include <esp_task_wdt.h>
#include <OneWire.h>
#include <DallasTemperature.h>

#include "config.h"
#include "sampling.h"
#include "dsp_pipeline.h"
#include "inference.h"
#include "codec.hpp"
#include "lorawan.h"

static const char* TAG = "MAIN";

// ============================================================
// Inter-task communication via FreeRTOS queues
// ============================================================
static QueueHandle_t samples_queue;    // float[FFT_SIZE] buffers
static QueueHandle_t dsp_queue;        // dsp_result_t results
static QueueHandle_t payload_queue;    // uint8_t[PAYLOAD_SIZE] payloads

// Temperature sensors
static OneWire oneWire_oil(TEMP_SENSOR_PIN);
static OneWire oneWire_amb(AMBIENT_TEMP_PIN);
static DallasTemperature oil_sensor(&oneWire_oil);
static DallasTemperature amb_sensor(&oneWire_amb);

// Device ID (read from NVS or hardcoded)
static uint16_t device_id = 0x04D2; // Default — overridden from NVS in setup()

// ============================================================
// Task 1: Continuous DMA Sampling
// Reads 512 samples at 2560Hz and pushes to DSP queue
// ============================================================
void sampling_task(void* params) {
    static float sample_buffer[FFT_SIZE];

    while (true) {
        if (sampling_read(sample_buffer)) {
            // Send copy to DSP task via queue
            xQueueSend(samples_queue, sample_buffer, pdMS_TO_TICKS(100));
        } else {
            ESP_LOGW(TAG, "Sampling read failed, retrying...");
            vTaskDelay(pdMS_TO_TICKS(100));
        }
    }
}

// ============================================================
// Task 2: DSP Processing
// Receives raw samples, runs FFT, extracts harmonics
// ============================================================
void dsp_task(void* params) {
    static float recv_buffer[FFT_SIZE];
    dsp_result_t result;

    while (true) {
        if (xQueueReceive(samples_queue, recv_buffer, portMAX_DELAY)) {
            dsp_process(recv_buffer, &result);
            xQueueSend(dsp_queue, &result, pdMS_TO_TICKS(100));
        }
    }
}

// ============================================================
// Task 3: Inference + Payload Encoding
// Receives DSP results, reads temperature, runs TFLite,
// encodes 12-byte payload and queues for LoRaWAN
// ============================================================
void inference_task(void* params) {
    dsp_result_t dsp;
    inference_result_t inf;
    uint8_t payload[PAYLOAD_SIZE];

    while (true) {
        if (xQueueReceive(dsp_queue, &dsp, portMAX_DELAY)) {
            // Read temperature sensors
            oil_sensor.requestTemperatures();
            amb_sensor.requestTemperatures();
            float t_oil = oil_sensor.getTempCByIndex(0);
            float t_amb = amb_sensor.getTempCByIndex(0);
            float delta_t = t_oil - t_amb;

            // Handle sensor errors
            if (t_oil == DEVICE_DISCONNECTED_C || t_amb == DEVICE_DISCONNECTED_C) {
                ESP_LOGW(TAG, "Temperature sensor disconnected, using DSP-only estimate");
                delta_t = 20.0f; // Safe default
            }

            // Run TFLite inference
            if (inference_run(&dsp, delta_t, &inf)) {
                // Encode the 12-byte payload
                encode_telemetry(
                    device_id,
                    inf.thi_score,
                    inf.fault_code,
                    inf.confidence,
                    dsp.h3_ratio,
                    dsp.h5_ratio,
                    delta_t,
                    payload
                );

                xQueueSend(payload_queue, payload, pdMS_TO_TICKS(100));

                ESP_LOGI(TAG, "Payload ready — THI=%d fault=0x%02X ΔT=%.1f°C H3=%.3f H5=%.3f",
                         inf.thi_score, inf.fault_code, delta_t,
                         dsp.h3_ratio, dsp.h5_ratio);
            } else {
                ESP_LOGE(TAG, "Inference failed");
            }
        }
    }
}

// ============================================================
// Task 4: LoRaWAN Transmission
// Dequeues payloads and transmits at TX_INTERVAL
// ============================================================
void lorawan_task(void* params) {
    uint8_t payload[PAYLOAD_SIZE];
    TickType_t last_tx = 0;

    while (true) {
        lorawan_loop(); // Service LMIC state machine

        TickType_t now = xTaskGetTickCount();
        bool interval_elapsed = (now - last_tx) >= pdMS_TO_TICKS(TX_INTERVAL * 1000);

        if (interval_elapsed && !lorawan_is_busy()) {
            if (xQueueReceive(payload_queue, payload, 0)) {
                if (lorawan_send(payload)) {
                    last_tx = now;
                }
            }
        }

        vTaskDelay(pdMS_TO_TICKS(10)); // Yield to other tasks
    }
}

// ============================================================
// Setup & Loop
// ============================================================
void setup() {
    Serial.begin(115200);
    delay(1000);

    ESP_LOGI(TAG, "===========================================");
    ESP_LOGI(TAG, " Urja-Drishti V2.0 Edge Sentinel");
    ESP_LOGI(TAG, " ESP32-S3 | DMA I2S | FFT | TFLite | LoRa");
    ESP_LOGI(TAG, "===========================================");

    // Initialize subsystems
    sampling_init();
    dsp_init();

    if (!inference_init()) {
        ESP_LOGE(TAG, "FATAL: TFLite init failed. Halting.");
        while (true) { delay(1000); }
    }

    lorawan_init();

    // Initialize temperature sensors
    oil_sensor.begin();
    amb_sensor.begin();

    // Create FreeRTOS queues
    samples_queue = xQueueCreate(2, sizeof(float) * FFT_SIZE);
    dsp_queue     = xQueueCreate(2, sizeof(dsp_result_t));
    payload_queue = xQueueCreate(4, PAYLOAD_SIZE);

    // Launch FreeRTOS tasks pinned to cores
    // Core 0: Sampling + DSP (real-time critical)
    // Core 1: Inference + LoRaWAN (compute + I/O)
    xTaskCreatePinnedToCore(sampling_task,  "Sampling",  TASK_STACK_SAMPLING,  NULL, TASK_PRIORITY_SAMPLING,  NULL, 0);
    xTaskCreatePinnedToCore(dsp_task,       "DSP",       TASK_STACK_DSP,       NULL, TASK_PRIORITY_DSP,       NULL, 0);
    xTaskCreatePinnedToCore(inference_task, "Inference", TASK_STACK_INFERENCE, NULL, TASK_PRIORITY_INFERENCE, NULL, 1);
    xTaskCreatePinnedToCore(lorawan_task,   "LoRaWAN",   TASK_STACK_LORAWAN,   NULL, TASK_PRIORITY_LORAWAN,   NULL, 1);

    // Enable hardware watchdog
    esp_task_wdt_init(WDT_TIMEOUT_SEC, true);

    ESP_LOGI(TAG, "All tasks launched. System running.");
}

void loop() {
    // Arduino loop() is unused — all work runs in FreeRTOS tasks
    vTaskDelay(pdMS_TO_TICKS(10000));
}
