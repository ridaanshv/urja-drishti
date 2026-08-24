export interface DelhiTransformer {
  id: number;
  device_id: number;
  name: string;
  substation: string;
  discom: "BSES Rajdhani (BRPL)" | "BSES Yamuna (BYPL)" | "Tata Power DDL (TPDDL)";
  zone: "South" | "North" | "Central" | "West" | "East";
  rating_kva: number;
  voltage_rating: string;
  qr_key: string;
  latitude: number;
  longitude: number;
  thi_score: number;
  fault_code: number;
  fault_label: string;
  confidence: number;
  h3_ratio: number;
  h5_ratio: number;
  delta_t_celsius: number;
  assigned_lineman?: string;
  dispatched_at?: string;
  status: "NORMAL" | "WARNING" | "CRITICAL" | "DISPATCHED";
  sop_action: string;
}

export interface DelhiFeederLine {
  id: string;
  name: string;
  voltage: string;
  discom: string;
  color: string;
  coordinates: [number, number][]; // [lat, lng]
}

export const DELHI_TRANSFORMERS: DelhiTransformer[] = [
  {
    id: 1,
    device_id: 0x04D2, // 1234
    name: "DTR-HK02 (Hauz Khas Village Feeder)",
    substation: "Hauz Khas 66/11kV Grid Substation",
    discom: "BSES Rajdhani (BRPL)",
    zone: "South",
    rating_kva: 160,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BRPL-HK02-2026",
    latitude: 28.5494,
    longitude: 77.2001,
    thi_score: 42,
    fault_code: 0x01,
    fault_label: "300Hz Mechanical Core Looseness",
    confidence: 94,
    h3_ratio: 0.552,
    h5_ratio: 0.117,
    delta_t_celsius: 18.2,
    status: "CRITICAL",
    sop_action: "Immediate torque inspection of core clamp bolts & bushing oil seals. Isolate load if resonance persists.",
  },
  {
    id: 2,
    device_id: 0x1A3F, // 6719
    name: "DTR-OK06 (Okhla Industrial Area Ph-III)",
    substation: "Okhla 33/11kV Substation",
    discom: "BSES Rajdhani (BRPL)",
    zone: "South",
    rating_kva: 250,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BRPL-OK06-2026",
    latitude: 28.5280,
    longitude: 77.2750,
    thi_score: 31,
    fault_code: 0x03,
    fault_label: "500Hz Inter-Turn Winding Fault",
    confidence: 97,
    h3_ratio: 0.184,
    h5_ratio: 0.682,
    delta_t_celsius: 34.8,
    status: "CRITICAL",
    sop_action: "Urgent load isolation via LT fuse switch. Perform DGA oil test and winding insulation resistance scan.",
  },
  {
    id: 3,
    device_id: 0x0E82, // 3714
    name: "DTR-SK03 (Saket District Centre)",
    substation: "Mehrauli-Saket 66/11kV Grid",
    discom: "BSES Rajdhani (BRPL)",
    zone: "South",
    rating_kva: 250,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BRPL-SK03-2026",
    latitude: 28.5244,
    longitude: 77.2177,
    thi_score: 68,
    fault_code: 0x01,
    fault_label: "Bushing Seal Vibration & Moderate Drift",
    confidence: 88,
    h3_ratio: 0.380,
    h5_ratio: 0.140,
    delta_t_celsius: 21.4,
    status: "WARNING",
    sop_action: "Inspect bushing gasket seals for micro-seepage. Verify vibration dampener mount tightness.",
  },
  {
    id: 4,
    device_id: 0x2B10, // 11024
    name: "DTR-CP01 (Connaught Place Inner Circle)",
    substation: "Barakhamba Road 33/11kV Substation",
    discom: "BSES Yamuna (BYPL)",
    zone: "Central",
    rating_kva: 200,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BYPL-CP01-2026",
    latitude: 28.6315,
    longitude: 77.2167,
    thi_score: 93,
    fault_code: 0x00,
    fault_label: "Normal Operation",
    confidence: 99,
    h3_ratio: 0.110,
    h5_ratio: 0.075,
    delta_t_celsius: 12.5,
    status: "NORMAL",
    sop_action: "Nominal operating profile. Routine quarterly inspection scheduled.",
  },
  {
    id: 5,
    device_id: 0x3F41, // 16193
    name: "DTR-RO05 (Rohini Sector-14 Feeder)",
    substation: "Rohini 66/11kV Substation",
    discom: "Tata Power DDL (TPDDL)",
    zone: "North",
    rating_kva: 160,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-TPDDL-RO05-2026",
    latitude: 28.7145,
    longitude: 77.1275,
    thi_score: 54,
    fault_code: 0x02,
    fault_label: "Thermal Overload & Phase Unbalance",
    confidence: 91,
    h3_ratio: 0.410,
    h5_ratio: 0.390,
    delta_t_celsius: 29.8,
    status: "WARNING",
    sop_action: "Check phase load distribution with thermal imaging gun. Disconnect unsanctioned commercial taps.",
  },
  {
    id: 6,
    device_id: 0x4A12, // 18962
    name: "DTR-DW04 (Dwarka Sector 12 Sub-Grid)",
    substation: "Dwarka 66/11kV Grid",
    discom: "BSES Rajdhani (BRPL)",
    zone: "West",
    rating_kva: 200,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BRPL-DW04-2026",
    latitude: 28.5921,
    longitude: 77.0460,
    thi_score: 89,
    fault_code: 0x00,
    fault_label: "Normal Operation",
    confidence: 98,
    h3_ratio: 0.125,
    h5_ratio: 0.088,
    delta_t_celsius: 14.1,
    status: "NORMAL",
    sop_action: "All metrics nominal. Infrasound harmonics well below IEEE C57 limits.",
  },
  {
    id: 7,
    device_id: 0x5C99, // 23705
    name: "DTR-CC07 (Chandni Chowk Heritage Feeder)",
    substation: "Kashmere Gate 33/11kV Substation",
    discom: "BSES Yamuna (BYPL)",
    zone: "Central",
    rating_kva: 100,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BYPL-CC07-2026",
    latitude: 28.6506,
    longitude: 77.2303,
    thi_score: 72,
    fault_code: 0x01,
    fault_label: "Elevated 3rd Harmonic Vibration",
    confidence: 89,
    h3_ratio: 0.365,
    h5_ratio: 0.142,
    delta_t_celsius: 19.3,
    status: "WARNING",
    sop_action: "Check structural mounting brackets and grounding terminal resistance.",
  },
  {
    id: 8,
    device_id: 0x6D80, // 28032
    name: "DTR-JP08 (Janakpuri District Centre)",
    substation: "Janakpuri West 66/11kV Grid",
    discom: "BSES Rajdhani (BRPL)",
    zone: "West",
    rating_kva: 160,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BRPL-JP08-2026",
    latitude: 28.6297,
    longitude: 77.0818,
    thi_score: 91,
    fault_code: 0x00,
    fault_label: "Normal Operation",
    confidence: 96,
    h3_ratio: 0.130,
    h5_ratio: 0.092,
    delta_t_celsius: 13.7,
    status: "NORMAL",
    sop_action: "Normal telemetry. Harmonic distortion index is within green threshold.",
  },
  {
    id: 9,
    device_id: 0x7E15, // 32277
    name: "DTR-KB09 (Karol Bagh Gurudwara Road)",
    substation: "Pusa Road 33/11kV Substation",
    discom: "BSES Yamuna (BYPL)",
    zone: "Central",
    rating_kva: 160,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BYPL-KB09-2026",
    latitude: 28.6517,
    longitude: 77.1906,
    thi_score: 61,
    fault_code: 0x01,
    fault_label: "Core Clamping Bolt Slack",
    confidence: 87,
    h3_ratio: 0.420,
    h5_ratio: 0.160,
    delta_t_celsius: 23.1,
    status: "WARNING",
    sop_action: "Tighten outer casing clamp bolts to 45 N·m torque. Inspect oil level indicator.",
  },
  {
    id: 10,
    device_id: 0x8F90, // 36752
    name: "DTR-MV10 (Mayur Vihar Phase-1 Sub-Ring)",
    substation: "Mayur Vihar 33/11kV Substation",
    discom: "BSES Yamuna (BYPL)",
    zone: "East",
    rating_kva: 200,
    voltage_rating: "11kV / 415V",
    qr_key: "QR-DL-BYPL-MV10-2026",
    latitude: 28.6083,
    longitude: 77.2954,
    thi_score: 87,
    fault_code: 0x00,
    fault_label: "Normal Operation",
    confidence: 95,
    h3_ratio: 0.140,
    h5_ratio: 0.085,
    delta_t_celsius: 15.0,
    status: "NORMAL",
    sop_action: "All metrics healthy. Zero anomalies flagged by TFLite Micro classifier.",
  },
];

export const DELHI_FEEDER_LINES: DelhiFeederLine[] = [
  {
    id: "FDR-SOUTH-11KV",
    name: "BRPL South Delhi 11kV Radial Feeder",
    voltage: "11kV",
    discom: "BSES Rajdhani Power Limited",
    color: "#38bdf8",
    coordinates: [
      [28.5244, 77.2177], // Saket
      [28.5494, 77.2001], // Hauz Khas
      [28.5280, 77.2750], // Okhla
    ],
  },
  {
    id: "FDR-CENTRAL-11KV",
    name: "BYPL Central Delhi Heritage Grid",
    voltage: "11kV",
    discom: "BSES Yamuna Power Limited",
    color: "#f59e0b",
    coordinates: [
      [28.6315, 77.2167], // CP
      [28.6517, 77.1906], // Karol Bagh
      [28.6506, 77.2303], // Chandni Chowk
      [28.6083, 77.2954], // Mayur Vihar
    ],
  },
  {
    id: "FDR-WEST-NORTH-11KV",
    name: "TPDDL-BRPL Inter-Grid Link",
    voltage: "11kV",
    discom: "Tata Power & BSES",
    color: "#a855f7",
    coordinates: [
      [28.5921, 77.0460], // Dwarka
      [28.6297, 77.0818], // Janakpuri
      [28.7145, 77.1275], // Rohini
    ],
  },
];

export const LINEMAN_UNITS = [
  {
    id: "LM-01",
    name: "Ramesh Kumar",
    phone: "+91 98101 23456",
    vehicle: "Quick Response Van DL-1VC-8921",
    zone: "South Delhi (Hauz Khas / Saket)",
    status: "AVAILABLE",
    app_id: "urja-companion-rk01",
  },
  {
    id: "LM-02",
    name: "Suresh Singh",
    phone: "+91 98112 34567",
    vehicle: "Rapid Intervention Motorcycle DL-2S-4412",
    zone: "Central Delhi (CP / Chandni Chowk)",
    status: "AVAILABLE",
    app_id: "urja-companion-ss02",
  },
  {
    id: "LM-03",
    name: "Anil Sharma",
    phone: "+91 98123 45678",
    vehicle: "Emergency Line Truck DL-1L-9043",
    zone: "North & West Delhi (Rohini / Dwarka)",
    status: "AVAILABLE",
    app_id: "urja-companion-as03",
  },
];
