import time
import struct
import requests
import random
import argparse
import numpy as np

# ==============================================================================
# Urja-Drishti (V2.0) Synthetic LoRaWAN Telemetry Generator
# Implements:
#  - 512-sample waveform generation @ 2560Hz (df = 5.0 Hz)
#  - Hamming window + Radix-2 FFT
#  - H1 (100Hz), H3 (300Hz), H5 (500Hz) harmonic energy extraction
#  - Non-Harmonic Energy Ratio (NHER) noise rejection gate (drop if NHER > 0.65)
#  - 12-byte packed binary codec with CRC16-CCITT
#  - Last Gasp (0x0F) transmission on grid power collapse
# ==============================================================================

SAMPLE_RATE = 2560
NUM_SAMPLES = 512
DELTA_F = SAMPLE_RATE / NUM_SAMPLES  # 5.0 Hz

# Harmonic target bins
BIN_H1 = int(100.0 / DELTA_F)  # Bin 20
BIN_H3 = int(300.0 / DELTA_F)  # Bin 60
BIN_H5 = int(500.0 / DELTA_F)  # Bin 100

def calc_crc16(data: bytes) -> int:
    """CRC16-CCITT with polynomial 0x1021, init 0xFFFF."""
    crc = 0xFFFF
    for byte in data:
        crc ^= (byte << 8)
        for _ in range(8):
            if crc & 0x8000:
                crc = (crc << 1) ^ 0x1021
            else:
                crc = crc << 1
            crc &= 0xFFFF
    return crc

def synthesize_vibration_waveform(mode="normal"):
    """
    Synthesize 512-sample time series based on operational state.
    Modes:
      - normal: strong 100Hz magnetostriction, low harmonics
      - looseness: elevated 300Hz (H3) core vibration
      - winding_fault: elevated 500Hz (H5) inter-turn fault
      - thermal_runaway: elevated harmonics + high temp
      - noisy: high ambient wind/rain noise (should trigger NHER rejection)
      - grid_collapse: line current collapses to zero (triggers Last Gasp 0x0F)
    """
    t = np.arange(NUM_SAMPLES) / SAMPLE_RATE
    
    if mode == "grid_collapse":
        # Zero vibration / power collapse
        return np.zeros(NUM_SAMPLES), 0.0, 0x0F, 100.0

    if mode == "noisy":
        # Broadband noise exceeding NHER > 0.65
        noise = np.random.normal(0, 1.5, NUM_SAMPLES)
        return noise, 25.0, 0x00, 50.0

    # Base 100Hz fundamental magnetostriction
    h1 = 1.0 * np.sin(2 * np.pi * 100 * t)

    if mode == "looseness":
        # Mechanical core looseness -> elevated 300Hz
        h3 = 0.55 * np.sin(2 * np.pi * 300 * t + 0.3)
        h5 = 0.12 * np.sin(2 * np.pi * 500 * t)
        noise = np.random.normal(0, 0.05, NUM_SAMPLES)
        delta_t = np.random.uniform(14.0, 22.0)
        expected_fault = 0x01
    elif mode == "winding_fault":
        # Inter-turn winding fault -> elevated 500Hz
        h3 = 0.15 * np.sin(2 * np.pi * 300 * t)
        h5 = 0.65 * np.sin(2 * np.pi * 500 * t + 0.5)
        noise = np.random.normal(0, 0.05, NUM_SAMPLES)
        delta_t = np.random.uniform(26.0, 38.0)
        expected_fault = 0x03
    elif mode == "thermal_runaway":
        # Overfluxing / Overload
        h3 = 0.40 * np.sin(2 * np.pi * 300 * t)
        h5 = 0.45 * np.sin(2 * np.pi * 500 * t)
        noise = np.random.normal(0, 0.08, NUM_SAMPLES)
        delta_t = np.random.uniform(28.0, 42.0)
        expected_fault = 0x02
    else:  # Normal
        h3 = 0.12 * np.sin(2 * np.pi * 300 * t)
        h5 = 0.08 * np.sin(2 * np.pi * 500 * t)
        noise = np.random.normal(0, 0.04, NUM_SAMPLES)
        delta_t = np.random.uniform(10.0, 20.0)
        expected_fault = 0x00

    waveform = h1 + h3 + h5 + noise
    return waveform, delta_t, expected_fault, 95.0

def process_dsp_and_nher(waveform):
    """
    Applies Hamming window, computes FFT, checks NHER gate,
    and returns (h3_ratio, h5_ratio, thi_score, is_valid).
    """
    if np.all(waveform == 0):
        # Last gasp or zero signal
        return 0.0, 0.0, 0, True

    # 1. Apply Hamming Window
    window = np.hamming(NUM_SAMPLES)
    windowed = waveform * window

    # 2. Radix-2 Real FFT
    fft_vals = np.fft.rfft(windowed)
    magnitudes = np.abs(fft_vals) / (NUM_SAMPLES / 2)

    # 3. Energy computation for NHER (Non-Harmonic Energy Ratio)
    total_energy = np.sum(magnitudes ** 2)
    
    # Harmonic energy within +/- 1 bin of 100, 300, 500 Hz
    harmonic_mask = np.zeros_like(magnitudes, dtype=bool)
    for b in [BIN_H1, BIN_H3, BIN_H5]:
        start = max(0, b - 1)
        end = min(len(magnitudes), b + 2)
        harmonic_mask[start:end] = True

    harmonic_energy = np.sum(magnitudes[harmonic_mask] ** 2)
    non_harmonic_energy = total_energy - harmonic_energy
    nher = non_harmonic_energy / (total_energy + 1e-9)

    # Noise rejection gate (drop frames if NHER > 0.65)
    if nher > 0.65:
        return 0.0, 0.0, 0, False

    # 4. Extract harmonic magnitudes (with peak interpolation)
    mag_h1 = np.max(magnitudes[BIN_H1 - 1 : BIN_H1 + 2])
    mag_h3 = np.max(magnitudes[BIN_H3 - 1 : BIN_H3 + 2])
    mag_h5 = np.max(magnitudes[BIN_H5 - 1 : BIN_H5 + 2])

    h3_ratio = float(mag_h3 / (mag_h1 + 1e-6))
    h5_ratio = float(mag_h5 / (mag_h1 + 1e-6))

    # Compute THI (Transformer Health Index 0-100%)
    # Penalty based on harmonic degradation
    penalty = (h3_ratio * 40.0) + (h5_ratio * 50.0)
    thi_score = int(np.clip(100.0 - penalty, 5.0, 98.0))

    return h3_ratio, h5_ratio, thi_score, True

def pack_12byte_payload(device_id, thi_score, fault_code, confidence, h3_ratio, h5_ratio, delta_t):
    """Bit-pack into 96-bit big-endian payload."""
    conf_scaled = int(round((confidence / 100.0) * 15)) & 0x0F
    byte3 = ((fault_code & 0x0F) << 4) | conf_scaled

    h3_val = int(min(65535, max(0, round(h3_ratio * 1000))))
    h5_val = int(min(65535, max(0, round(h5_ratio * 1000))))
    dt_val = int(min(32767, max(-32768, round(delta_t * 10))))

    fmt = ">H B B H H h"
    data = struct.pack(fmt, device_id, thi_score, byte3, h3_val, h5_val, dt_val)

    crc = calc_crc16(data)
    payload = data + struct.pack(">H", crc)
    return payload.hex()

def main():
    parser = argparse.ArgumentParser(description="Urja-Drishti Synthetic Telemetry Generator")
    parser.add_argument("--url", default="http://localhost:8080/api/ingest", help="Ingestion webhook URL")
    parser.add_argument("--device-id", type=int, default=1234, help="Transformer Device ID (uint16)")
    parser.add_argument("--interval", type=float, default=3.0, help="Uplink interval in seconds")
    parser.add_argument("--mode", choices=["cycle", "normal", "looseness", "winding_fault", "thermal_runaway", "noisy", "grid_collapse"], default="cycle", help="Fault simulation mode")
    args = parser.parse_args()

    print("==========================================================")
    print("  Urja-Drishti (V2.0) Synthetic Telemetry Node Running")
    print(f"  Device ID: 0x{args.device_id:04X} ({args.device_id})")
    print(f"  Target:    {args.url}")
    print(f"  Mode:      {args.mode}")
    print("==========================================================")

    modes = ["normal", "normal", "looseness", "normal", "thermal_runaway", "winding_fault", "grid_collapse"]
    cycle_idx = 0

    while True:
        mode = args.mode
        if mode == "cycle":
            mode = modes[cycle_idx % len(modes)]
            cycle_idx += 1

        waveform, delta_t, fault_code, confidence = synthesize_vibration_waveform(mode)
        h3_ratio, h5_ratio, thi_score, valid = process_dsp_and_nher(waveform)

        if not valid:
            print(f"[REJECTED] Frame dropped by NHER noise gate (mode: {mode})")
            time.sleep(args.interval)
            continue

        if fault_code == 0x0F:
            thi_score = 0
            confidence = 100.0

        hex_payload = pack_12byte_payload(
            args.device_id, thi_score, fault_code, confidence, h3_ratio, h5_ratio, delta_t
        )

        try:
            res = requests.post(args.url, json={"payload": hex_payload}, timeout=4)
            status_symbol = "✓" if res.status_code == 200 else "✗"
            print(f"[{status_symbol}] Sent Mode={mode:<15} THI={thi_score:>3}% Fault=0x{fault_code:X} ΔT={delta_t:>4.1f}°C H3={h3_ratio:.3f} H5={h5_ratio:.3f} -> Status {res.status_code}")
        except Exception as e:
            print(f"[✗] Error connecting to {args.url}: {e}")

        time.sleep(args.interval)

if __name__ == "__main__":
    main()
