#pragma once
#include <stdint.h>
#include "config.h"

// ============================================================
// DSP Pipeline Module
// Performs windowed FFT using ESP-DSP, extracts harmonic
// magnitudes and computes H3/H5 ratios relative to fundamental
// ============================================================

/// DSP results struct
typedef struct {
    float h1_magnitude;    // Fundamental (100Hz) magnitude
    float h3_magnitude;    // 3rd harmonic (300Hz) magnitude
    float h5_magnitude;    // 5th harmonic (500Hz) magnitude
    float h3_ratio;        // H3/H1 ratio
    float h5_ratio;        // H5/H1 ratio
    float rms_vibration;   // RMS of the full waveform
    float spectral_centroid; // Weighted average frequency
} dsp_result_t;

/// Initialize ESP-DSP FFT tables
void dsp_init();

/// Run Hanning-windowed FFT and extract harmonic features
/// @param samples Input buffer of FFT_SIZE float samples
/// @param result  Output DSP results
void dsp_process(const float* samples, dsp_result_t* result);
