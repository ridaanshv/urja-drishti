#pragma once

// ============================================================
// Urja-Drishti V2.0 Firmware Configuration
// ESP32-S3 Edge AI Sentinel for Distribution Transformers
// ============================================================

// --- I2S / ADC Configuration ---
#define SAMPLE_RATE       2560    // Hz — 50Hz fundamental × 51.2 (Nyquist covers up to ~1280Hz)
#define FFT_SIZE          512     // Power of 2 — covers ~5 fundamental cycles
#define I2S_PORT          I2S_NUM_0
#define I2S_BCK_PIN       4
#define I2S_WS_PIN        5
#define I2S_DATA_IN_PIN   6
#define I2S_BITS_PER_SAMPLE I2S_BITS_PER_SAMPLE_32BIT

// --- DSP Pipeline ---
#define FUNDAMENTAL_FREQ  100.0f  // Hz — Magnetostriction fundamental (2× mains 50Hz)
#define H3_FREQ           300.0f  // 3rd harmonic of magnetostriction
#define H5_FREQ           500.0f  // 5th harmonic of magnetostriction
#define FREQ_RESOLUTION   ((float)SAMPLE_RATE / FFT_SIZE)  // ~5 Hz per bin

// FFT bin indices for harmonics
#define BIN_FUNDAMENTAL   ((int)(FUNDAMENTAL_FREQ / FREQ_RESOLUTION))  // bin 20
#define BIN_H3            ((int)(H3_FREQ / FREQ_RESOLUTION))            // bin 60
#define BIN_H5            ((int)(H5_FREQ / FREQ_RESOLUTION))            // bin 100

// --- TFLite Micro ---
#define TFLITE_ARENA_SIZE 32768   // 32KB tensor arena
#define MODEL_INPUT_SIZE  5       // [h1_mag, h3_ratio, h5_ratio, delta_t, rms_vibration]
#define MODEL_OUTPUT_SIZE 2       // [thi_score, fault_code]

// --- Temperature Sensor (DS18B20 / NTC) ---
#define TEMP_SENSOR_PIN   7
#define AMBIENT_TEMP_PIN  8

// --- LoRaWAN (LMIC) ---
#define LORA_NSS_PIN      10
#define LORA_RST_PIN      14
#define LORA_DIO0_PIN     2
#define LORA_DIO1_PIN     3

// Transmission interval (seconds)
#define TX_INTERVAL       30

// --- Payload ---
#define PAYLOAD_SIZE      12      // bytes (see protocol spec)

// --- LED Status ---
#define LED_STATUS_PIN    48      // Built-in RGB on ESP32-S3 DevKitC

// --- Watchdog ---
#define WDT_TIMEOUT_SEC   60

// --- FreeRTOS Task Priorities ---
#define TASK_PRIORITY_SAMPLING   5
#define TASK_PRIORITY_DSP        4
#define TASK_PRIORITY_INFERENCE  3
#define TASK_PRIORITY_LORAWAN    2
#define TASK_PRIORITY_STATUS     1

// Stack sizes (words)
#define TASK_STACK_SAMPLING   4096
#define TASK_STACK_DSP        8192
#define TASK_STACK_INFERENCE   16384
#define TASK_STACK_LORAWAN    4096
