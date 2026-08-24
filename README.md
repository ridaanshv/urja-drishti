# Urja-Drishti V2.0

**Edge-AI Sentinel & Predictive Health Monitoring Grid Platform for Distribution Transformers**

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)
![Platform](https://img.shields.io/badge/platform-ESP32--S3-orange)

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  ESP32-S3 Edge Node                                             │
│  DMA I2S → FFT → TFLite Micro → 12-byte Payload → LoRaWAN     │
└─────────────┬───────────────────────────────────────────────────┘
              │ ChirpStack LNS Webhook
              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Fastify Ingestion Engine (apps/backend)                        │
│  CRC16 Decode → TimescaleDB → Redis Pub/Sub → Dispatch Rules   │
└──────┬──────────────────────────────────────┬───────────────────┘
       │ WebSocket                             │ Push Notification
       ▼                                       ▼
┌──────────────────┐                ┌──────────────────────────┐
│  Next.js SCADA   │                │  React Native Lineman    │
│  Portal          │                │  Field Companion         │
│  (apps/web)      │                │  (apps/mobile)           │
└──────────────────┘                └──────────────────────────┘
```

## Quick Start

```bash
# 1. Start infrastructure
cd docker && docker-compose up -d

# 2. Install all dependencies
npm install

# 3. Start the backend
npm run dev --workspace=@urja-drishti/backend

# 4. Start the web portal
npm run dev --workspace=@urja-drishti/web

# 5. Fire up the simulator
cd simulator && pip install -r requirements.txt && python simulate_node.py
```

## Project Structure

```
urja-drishti/
├── apps/
│   ├── backend/          # Fastify ingestion engine
│   ├── web/              # Next.js 15 SCADA portal
│   └── mobile/           # React Native Expo lineman app
├── packages/
│   └── shared-types/     # Universal Zod schemas & TS types
├── firmware/             # ESP32-S3 PlatformIO C++ stubs
├── simulator/            # Python telemetry generator
└── docker/               # Docker Compose + SQL migrations
```

## 12-Byte Payload Format

| Offset | Bytes | Field         | Type     |
|--------|-------|---------------|----------|
| 0      | 2     | device_id     | uint16BE |
| 2      | 1     | thi_score     | uint8    |
| 3      | 1     | fault:conf    | nibbles  |
| 4      | 2     | h3_ratio×1000 | uint16BE |
| 6      | 2     | h5_ratio×1000 | uint16BE |
| 8      | 2     | ΔT×10         | int16BE  |
| 10     | 2     | CRC16-CCITT   | uint16BE |

## License

MIT
