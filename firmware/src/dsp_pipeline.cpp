#include "dsp_pipeline.h"
#include <esp_dsp.h>
#include <esp_log.h>
#include <math.h>
#include <string.h>

static const char* TAG = "DSP";

// ESP-DSP FFT working buffers (complex interleaved: [re0, im0, re1, im1, ...])
static float fft_buffer[FFT_SIZE * 2];
static float hanning_window[FFT_SIZE];

void dsp_init() {
    // Initialize ESP-DSP FFT tables
    esp_err_t err = dsps_fft2r_init_fc32(NULL, FFT_SIZE);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "FFT init failed: %s", esp_err_to_name(err));
        return;
    }

    // Pre-compute Hanning window coefficients
    dsps_wind_hann_f32(hanning_window, FFT_SIZE);

    ESP_LOGI(TAG, "DSP initialized — FFT size=%d, freq resolution=%.2f Hz",
             FFT_SIZE, FREQ_RESOLUTION);
}

void dsp_process(const float* samples, dsp_result_t* result) {
    // 1. Apply Hanning window and pack into complex buffer
    for (int i = 0; i < FFT_SIZE; i++) {
        fft_buffer[i * 2]     = samples[i] * hanning_window[i]; // Real
        fft_buffer[i * 2 + 1] = 0.0f;                           // Imaginary
    }

    // 2. In-place radix-2 FFT
    dsps_fft2r_fc32(fft_buffer, FFT_SIZE);

    // 3. Bit-reverse the output
    dsps_bit_rev_fc32(fft_buffer, FFT_SIZE);

    // 4. Compute magnitude spectrum (only first half — Nyquist)
    float magnitudes[FFT_SIZE / 2];
    for (int i = 0; i < FFT_SIZE / 2; i++) {
        float re = fft_buffer[i * 2];
        float im = fft_buffer[i * 2 + 1];
        magnitudes[i] = sqrtf(re * re + im * im) / (FFT_SIZE / 2); // Normalized
    }

    // 5. Extract harmonic magnitudes (with ±1 bin peak search for frequency drift)
    auto peak_mag = [&](int center_bin) -> float {
        float peak = magnitudes[center_bin];
        if (center_bin > 0) peak = fmaxf(peak, magnitudes[center_bin - 1]);
        if (center_bin < FFT_SIZE / 2 - 1) peak = fmaxf(peak, magnitudes[center_bin + 1]);
        return peak;
    };

    result->h1_magnitude = peak_mag(BIN_FUNDAMENTAL);
    result->h3_magnitude = peak_mag(BIN_H3);
    result->h5_magnitude = peak_mag(BIN_H5);

    // 6. Compute ratios (guard against division by zero)
    if (result->h1_magnitude > 1e-6f) {
        result->h3_ratio = result->h3_magnitude / result->h1_magnitude;
        result->h5_ratio = result->h5_magnitude / result->h1_magnitude;
    } else {
        result->h3_ratio = 0.0f;
        result->h5_ratio = 0.0f;
    }

    // 7. RMS vibration level
    float sum_sq = 0.0f;
    for (int i = 0; i < FFT_SIZE; i++) {
        sum_sq += samples[i] * samples[i];
    }
    result->rms_vibration = sqrtf(sum_sq / FFT_SIZE);

    // 8. Spectral centroid (weighted average frequency)
    float weighted_sum = 0.0f;
    float mag_sum = 0.0f;
    for (int i = 1; i < FFT_SIZE / 2; i++) {
        float freq = i * FREQ_RESOLUTION;
        weighted_sum += freq * magnitudes[i];
        mag_sum += magnitudes[i];
    }
    result->spectral_centroid = (mag_sum > 1e-6f) ? (weighted_sum / mag_sum) : 0.0f;

    ESP_LOGD(TAG, "DSP: H1=%.4f H3r=%.3f H5r=%.3f RMS=%.4f SC=%.1fHz",
             result->h1_magnitude, result->h3_ratio, result->h5_ratio,
             result->rms_vibration, result->spectral_centroid);
}
