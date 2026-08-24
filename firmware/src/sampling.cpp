#include "sampling.h"
#include <driver/i2s.h>
#include <esp_log.h>
#include <math.h>

static const char* TAG = "SAMPLING";

void sampling_init() {
    i2s_config_t i2s_config = {
        .mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX),
        .sample_rate = SAMPLE_RATE,
        .bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT,
        .channel_format = I2S_CHANNEL_FMT_ONLY_LEFT,
        .communication_format = I2S_COMM_FORMAT_STAND_I2S,
        .intr_alloc_flags = ESP_INTR_FLAG_LEVEL1,
        .dma_buf_count = 4,
        .dma_buf_len = FFT_SIZE / 2,  // 2 DMA buffers × 256 = 512 samples
        .use_apll = true,             // Use APLL for precise sample rate
        .tx_desc_auto_clear = false,
        .fixed_mclk = 0,
    };

    i2s_pin_config_t pin_config = {
        .bck_io_num = I2S_BCK_PIN,
        .ws_io_num = I2S_WS_PIN,
        .data_out_num = I2S_PIN_NO_CHANGE,
        .data_in_num = I2S_DATA_IN_PIN,
    };

    esp_err_t err = i2s_driver_install(I2S_PORT, &i2s_config, 0, NULL);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Failed to install I2S driver: %s", esp_err_to_name(err));
        return;
    }

    err = i2s_set_pin(I2S_PORT, &pin_config);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Failed to set I2S pins: %s", esp_err_to_name(err));
        return;
    }

    ESP_LOGI(TAG, "I2S DMA initialized — SR=%d Hz, FFT=%d samples", SAMPLE_RATE, FFT_SIZE);
}

bool sampling_read(float* buffer) {
    int32_t raw_samples[FFT_SIZE];
    size_t bytes_read = 0;
    size_t total_bytes = FFT_SIZE * sizeof(int32_t);

    esp_err_t err = i2s_read(I2S_PORT, raw_samples, total_bytes, &bytes_read, pdMS_TO_TICKS(1000));
    if (err != ESP_OK || bytes_read < total_bytes) {
        ESP_LOGE(TAG, "I2S DMA read timeout or short read: got %d/%d bytes", bytes_read, total_bytes);
        return false;
    }

    // Convert 32-bit signed PCM to normalized float [-1.0, 1.0]
    const float scale = 1.0f / (float)(1 << 23); // 24-bit effective range
    for (int i = 0; i < FFT_SIZE; i++) {
        // MEMS I2S data is left-aligned in 32 bits; shift right 8 to get 24-bit value
        int32_t sample_24 = raw_samples[i] >> 8;
        buffer[i] = (float)sample_24 * scale;
    }

    return true;
}
