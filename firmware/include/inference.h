#pragma once
#include <stdint.h>
#include "config.h"
#include "dsp_pipeline.h"

// ============================================================
// TFLite Micro Inference Module
// Runs a quantized int8 model for fault classification
// Input:  [h1_mag, h3_ratio, h5_ratio, delta_t, rms_vibration]
// Output: [thi_score (0-100), fault_code (0-15)]
// ============================================================

/// Inference output
typedef struct {
    uint8_t thi_score;     // Transformer Health Index (0-100)
    uint8_t fault_code;    // 0x00=OK, 0x01=AMBER, 0x02=RED, 0x03=CRITICAL, 0x0F=GRID_COLLAPSE
    uint8_t confidence;    // 0-15 (scaled to 0-100% in backend)
} inference_result_t;

/// Initialize TFLite Micro interpreter with the embedded model
/// @return true on success
bool inference_init();

/// Run inference on DSP features + temperature delta
/// @param dsp      DSP analysis results
/// @param delta_t  Temperature delta (oil - ambient) in Celsius
/// @param result   Output inference result
/// @return true on success
bool inference_run(const dsp_result_t* dsp, float delta_t, inference_result_t* result);
