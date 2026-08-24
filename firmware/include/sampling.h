#pragma once
#include <stdint.h>
#include "config.h"

// ============================================================
// DMA I2S Sampling Module
// Captures 512 samples from MEMS accelerometer at 2560 Hz
// using ESP32-S3 DMA I2S peripheral for zero-copy acquisition
// ============================================================

/// Initialize I2S peripheral in DMA mode
void sampling_init();

/// Read FFT_SIZE samples into the provided buffer (blocking)
/// @param buffer Output buffer of at least FFT_SIZE floats
/// @return true on success, false on DMA timeout
bool sampling_read(float* buffer);

/// FreeRTOS task function for continuous sampling
void sampling_task(void* params);
