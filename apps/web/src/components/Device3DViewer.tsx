"use client";

import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";

export interface ComponentHotspot {
  id: string;
  title: string;
  category: "Processor" | "RF & Comms" | "Acoustic Sensor" | "Thermal" | "Power" | "Grid Mount";
  specs: { [key: string]: string };
  description: string;
  position: [number, number, number];
}

export const HOTSPOTS: ComponentHotspot[] = [
  {
    id: "esp32s3",
    title: "ESP32-S3 Edge-AI Dual-Core MCU",
    category: "Processor",
    specs: {
      "Clock Speed": "240 MHz (Xtensa LX7)",
      "Neural Engine": "Vector Instructions for INT8 TFLite Micro",
      "Memory": "512 KB SRAM + 8 MB Octal PSRAM",
      "Sampling DMA": "24-bit I2S Continuous Ring Buffer",
      "Inference Latency": "4.2 ms per 512-point FFT frame",
    },
    description:
      "Core processing unit running FreeRTOS. Core 0 manages continuous DMA audio ingestion and FFT calculation; Core 1 executes the INT8 TinyML convolutional neural network for fault classification.",
    position: [0, 0.4, 0],
  },
  {
    id: "lora_antenna",
    title: "865MHz LoRaWAN High-Gain Antenna",
    category: "RF & Comms",
    specs: {
      "Frequency Band": "IN865 (865 - 867 MHz) & EU868",
      "Gain": "+3.5 dBi Omnidirectional Whip",
      "RF Transceiver": "Semtech SX1262 (+22 dBm TX)",
      "Modulation": "LoRa CSS (SF7-SF12, BW 125kHz)",
      "Transmission Range": "12 km Line-of-Sight / 3.5 km Urban",
    },
    description:
      "Long-range industrial RF transmitter equipped with gold-plated SMA brass connector. Encodes 12-byte packed binary telemetry packets with CRC16-CCITT for uplink to SCADA base stations.",
    position: [-0.9, 1.8, -0.6],
  },
  {
    id: "mems_probe",
    title: "Magnetic MEMS Infrasound Probe",
    category: "Acoustic Sensor",
    specs: {
      "Transducer Type": "Piezoelectric + Low-Noise MEMS",
      "Bandwidth": "10 Hz – 1280 Hz (Acoustic Infrasonic to Mid)",
      "Sampling Rate": "2560 Samples/sec (Δf = 5.0 Hz)",
      "Noise Floor": "-112 dBV/√Hz",
      "Mounting Force": "120 N Neodymium Magnetic Clamp",
    },
    description:
      "Direct-contact acoustic vibration sensor clamped directly to the steel transformer tank. Detects 100Hz magnetostrictive hum, 300Hz core looseness, and 500Hz winding harmonic resonance.",
    position: [1.8, -0.8, 1.0],
  },
  {
    id: "ir_sensor",
    title: "Contactless Dual IR Thermopile",
    category: "Thermal",
    specs: {
      "Optical Field of View": "35° Narrow Angle Germanium Lens",
      "Measurement Range": "-40°C to +125°C",
      "Accuracy": "±0.5°C over ambient",
      "Differential Metric": "ΔT = Tank Temp – Ambient Temp",
    },
    description:
      "Measures real-time transformer tank thermal rise against local ambient air. Flags phase imbalances and severe thermal overload when ΔT exceeds +25.0°C.",
    position: [0.7, 0.7, 0.6],
  },
  {
    id: "solar_power",
    title: "Solar & Vibration Energy Harvester",
    category: "Power",
    specs: {
      "Solar Cell": "High-Efficiency Monocrystalline (5.5V, 250mW)",
      "Magnetic Inductive": "Current transformer clamp on 11kV secondary",
      "Battery Storage": "3.2V 3200mAh LiFePO4 (3000+ Cycles)",
      "Buffer Storage": "2x 50F Supercapacitor Ultra-Low ESR Bank",
      "Self-Powered Life": "8+ Years Continuous Autonomous Operation",
    },
    description:
      "Dual-source hybrid energy harvesting system powering the sentinel device indefinitely without external electrical wiring or battery replacement.",
    position: [-0.3, 0.75, 0.1],
  },
  {
    id: "dtr_mount",
    title: "11kV Distribution Transformer Tank",
    category: "Grid Mount",
    specs: {
      "Rating": "250 kVA / 400 kVA / 630 kVA 11kV/415V",
      "Cooling": "ONAN (Oil Natural Air Natural) Radiator Fins",
      "Discom Grid": "BSES Rajdhani / BSES Yamuna / Tata Power DDL",
      "Protection Rating": "IP67 Weatherproof / Seismic Zone IV",
    },
    description:
      "Host distribution transformer. The sentinel unit magnetically attaches to the side-wall, non-invasively monitoring core vibration, harmonic distortion, and hot spots.",
    position: [-2.2, -0.5, -1.8],
  },
];

interface Device3DViewerProps {
  explodedPercent?: number;
  renderMode?: "realistic" | "cyberpunk" | "blueprint";
  showTransformer?: boolean;
  activeFrequencyHz?: number;
  onSelectHotspot?: (hotspot: ComponentHotspot) => void;
  selectedHotspotId?: string | null;
}

export default function Device3DViewer({
  explodedPercent = 0,
  renderMode = "realistic",
  showTransformer = true,
  activeFrequencyHz = 300,
  onSelectHotspot,
  selectedHotspotId,
}: Device3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Moving 3D Object References
  const explodedLidRef = useRef<THREE.Group | null>(null);
  const explodedPcbRef = useRef<THREE.Group | null>(null);
  const explodedBatteryRef = useRef<THREE.Group | null>(null);
  const explodedGasketRef = useRef<THREE.Mesh | null>(null);
  const sonicWaveMeshRef = useRef<THREE.Mesh | null>(null);
  const transformerGroupRef = useRef<THREE.Group | null>(null);
  const ledMeshRef = useRef<THREE.Mesh | null>(null);

  // Mouse & Orbit State
  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });
  const sphericalRef = useRef({ radius: 6.5, theta: 0.9, phi: 1.15 });
  const targetLookAtRef = useRef(new THREE.Vector3(0, 0, 0));

  // Initialize Three.js Scene
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    cameraRef.current = camera;
    updateCameraPosition();

    // 2. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    rendererRef.current = renderer;

    container.replaceChildren(renderer.domElement);

    // 3. Dynamic Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const mainKeyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    mainKeyLight.position.set(6, 10, 6);
    mainKeyLight.castShadow = true;
    scene.add(mainKeyLight);

    const blueFillLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    blueFillLight.position.set(-6, -2, -4);
    scene.add(blueFillLight);

    const amberRimLight = new THREE.DirectionalLight(0xf59e0b, 1.2);
    amberRimLight.position.set(4, -4, -6);
    scene.add(amberRimLight);

    // 4. Ground Grid & Shadow Base
    const gridHelper = new THREE.GridHelper(24, 48, 0x0284c7, 0x1e293b);
    gridHelper.position.y = -2.2;
    scene.add(gridHelper);

    // 5. Build 3D Models
    buildSentinelDevice(scene);
    buildTransformerDigitalTwin(scene);
    buildSonicWaveEmitter(scene);

    // 6. Animation Loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Animate Sonic Resonance Waves
      if (sonicWaveMeshRef.current) {
        const waveScale = 1.0 + (elapsed * 2.5) % 3.0;
        sonicWaveMeshRef.current.scale.set(waveScale, waveScale, waveScale);
        const waveMat = sonicWaveMeshRef.current.material as THREE.MeshBasicMaterial;
        waveMat.opacity = Math.max(0, 1.0 - waveScale / 3.5);
      }

      // Animate Status LED Blinking
      if (ledMeshRef.current) {
        const ledMat = ledMeshRef.current.material as THREE.MeshStandardMaterial;
        const pulse = Math.sin(elapsed * 6.0) * 0.5 + 0.5;
        ledMat.emissiveIntensity = 0.5 + pulse * 2.0;
      }

      renderer.render(scene, camera);
    };

    animate();

    // 7. Resize Observer
    const handleResize = () => {
      if (!containerRef.current || !camera || !renderer) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, []);

  // Camera position calculation helper
  const updateCameraPosition = () => {
    if (!cameraRef.current) return;
    const { radius, theta, phi } = sphericalRef.current;
    const x = radius * Math.sin(phi) * Math.sin(theta);
    const y = radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.cos(theta);

    cameraRef.current.position.set(x, y, z);
    cameraRef.current.lookAt(targetLookAtRef.current);
  };

  // Build the 3D Urja-Drishti Sentinel Device Model
  const buildSentinelDevice = (scene: THREE.Scene) => {
    const sentinelGroup = new THREE.Group();
    sentinelGroup.position.set(0, 0, 0);

    // --- A. Base Enclosure Chassis (Milled Dark Aluminum) ---
    const baseGeo = new THREE.BoxGeometry(2.4, 0.8, 1.8);
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.85,
      roughness: 0.25,
    });
    const baseMesh = new THREE.Mesh(baseGeo, metalMat);
    baseMesh.position.y = 0;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    sentinelGroup.add(baseMesh);

    // Heat sink cooling fins on back
    for (let i = -0.9; i <= 0.9; i += 0.3) {
      const finGeo = new THREE.BoxGeometry(0.08, 0.7, 0.3);
      const finMesh = new THREE.Mesh(finGeo, metalMat);
      finMesh.position.set(i, 0, -1.0);
      sentinelGroup.add(finMesh);
    }

    // 4x Neodymium Magnetic Mounting Feet
    const footMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.1 });
    const footPositions = [
      [-1.0, -0.45, -0.7],
      [1.0, -0.45, -0.7],
      [-1.0, -0.45, 0.7],
      [1.0, -0.45, 0.7],
    ];
    footPositions.forEach(([x, y, z]) => {
      const footGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.15, 16);
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(x, y, z);
      sentinelGroup.add(foot);
    });

    // --- B. Exploded Layer 1: Internal PCB Subsystem ---
    const pcbGroup = new THREE.Group();
    explodedPcbRef.current = pcbGroup;

    // Green FR4 Circuit Board
    const pcbGeo = new THREE.BoxGeometry(2.1, 0.05, 1.5);
    const pcbMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.3, metalness: 0.2 });
    const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
    pcbGroup.add(pcbMesh);

    // ESP32-S3 Processor Chip with RF Shield
    const espGeo = new THREE.BoxGeometry(0.6, 0.08, 0.6);
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.95, roughness: 0.15 });
    const espMesh = new THREE.Mesh(espGeo, shieldMat);
    espMesh.position.set(-0.5, 0.06, -0.2);
    pcbGroup.add(espMesh);

    // Semtech SX1262 LoRa Chip
    const loraChipGeo = new THREE.BoxGeometry(0.35, 0.06, 0.35);
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
    const loraChip = new THREE.Mesh(loraChipGeo, chipMat);
    loraChip.position.set(-0.6, 0.05, 0.4);
    pcbGroup.add(loraChip);

    // I2S 24-bit ADC & Audio DSP Filter IC
    const adcChip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.4), chipMat);
    adcChip.position.set(0.6, 0.05, 0.3);
    pcbGroup.add(adcChip);

    // Gold ENIG Traces & Capacitors
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 });
    for (let j = 0; j < 8; j++) {
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.2), goldMat);
      trace.position.set(0.2 + (j % 3) * 0.2, 0.05, -0.4 + Math.floor(j / 3) * 0.3);
      pcbGroup.add(trace);
    }

    pcbGroup.position.set(0, 0.15, 0);
    sentinelGroup.add(pcbGroup);

    // --- C. Exploded Layer 2: LiFePO4 Battery & Supercapacitors ---
    const battGroup = new THREE.Group();
    explodedBatteryRef.current = battGroup;

    // LiFePO4 Cell (Blue cylinder)
    const battGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.2, 20);
    const battMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.4, roughness: 0.3 });
    const battMesh = new THREE.Mesh(battGeo, battMat);
    battMesh.rotation.z = Math.PI / 2;
    battMesh.position.set(0.3, 0.25, -0.3);
    battGroup.add(battMesh);

    // Dual 50F Supercapacitor Cylinders
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.2 });
    const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 16), capMat);
    cap1.position.set(0.2, 0.25, 0.35);
    const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 16), capMat);
    cap2.position.set(0.65, 0.25, 0.35);
    battGroup.add(cap1);
    battGroup.add(cap2);

    battGroup.position.set(0, 0.15, 0);
    sentinelGroup.add(battGroup);

    // --- D. Exploded Layer 3: Silicone Waterproof Gasket ---
    const gasketGeo = new THREE.BoxGeometry(2.35, 0.04, 1.75);
    const gasketMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      roughness: 0.8,
    });
    const gasketMesh = new THREE.Mesh(gasketGeo, gasketMat);
    gasketMesh.position.y = 0.42;
    explodedGasketRef.current = gasketMesh;
    sentinelGroup.add(gasketMesh);

    // --- E. Exploded Layer 4: Top Polycarbonate Enclosure Lid ---
    const lidGroup = new THREE.Group();
    explodedLidRef.current = lidGroup;

    const lidGeo = new THREE.BoxGeometry(2.4, 0.25, 1.8);
    const lidMesh = new THREE.Mesh(lidGeo, metalMat);
    lidMesh.castShadow = true;
    lidGroup.add(lidMesh);

    // Monocrystalline Solar Panel on Lid
    const solarGeo = new THREE.BoxGeometry(1.4, 0.04, 1.1);
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.1,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.2,
    });
    const solarMesh = new THREE.Mesh(solarGeo, solarMat);
    solarMesh.position.set(-0.3, 0.14, 0);
    lidGroup.add(solarMesh);

    // Contactless IR Thermopile Window
    const irGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.06, 16);
    const irMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.8, roughness: 0.2 });
    const irMesh = new THREE.Mesh(irGeo, irMat);
    irMesh.position.set(0.7, 0.14, 0.5);
    lidGroup.add(irMesh);

    // 865MHz LoRa Whip Antenna
    const antBaseGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.2, 16);
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.95, roughness: 0.1 });
    const antBase = new THREE.Mesh(antBaseGeo, brassMat);
    antBase.position.set(-0.9, 0.22, -0.6);
    lidGroup.add(antBase);

    const whipGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.8, 16);
    const whipMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
    const whipMesh = new THREE.Mesh(whipGeo, whipMat);
    whipMesh.position.set(-0.9, 1.1, -0.6);
    lidGroup.add(whipMesh);

    // Multi-Color Status LED
    const ledGeo = new THREE.SphereGeometry(0.06, 12, 12);
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.5,
    });
    const ledMesh = new THREE.Mesh(ledGeo, ledMat);
    ledMesh.position.set(0.7, 0.15, -0.5);
    ledMeshRef.current = ledMesh;
    lidGroup.add(ledMesh);

    // 4x Stainless Steel Corner Allen Bolts
    const boltMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
    const boltPositions = [
      [-1.05, 0.14, -0.75],
      [1.05, 0.14, -0.75],
      [-1.05, 0.14, 0.75],
      [1.05, 0.14, 0.75],
    ];
    boltPositions.forEach(([bx, by, bz]) => {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), boltMat);
      bolt.position.set(bx, by, bz);
      lidGroup.add(bolt);
    });

    lidGroup.position.set(0, 0.55, 0);
    sentinelGroup.add(lidGroup);

    // --- F. External Sensor Cable & Magnetic Contact Probe ---
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.2, 0, 0.2),
      new THREE.Vector3(1.5, -0.2, 0.4),
      new THREE.Vector3(1.7, -0.6, 0.8),
      new THREE.Vector3(1.8, -0.8, 1.0),
    ]);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 20, 0.04, 8, false);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const cableMesh = new THREE.Mesh(cableGeo, cableMat);
    sentinelGroup.add(cableMesh);

    // Magnetic Contact Sensor Head (Probe)
    const probeGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.4, 16);
    const probeMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.2 });
    const probeMesh = new THREE.Mesh(probeGeo, probeMat);
    probeMesh.position.set(1.8, -0.8, 1.0);
    sentinelGroup.add(probeMesh);

    scene.add(sentinelGroup);
  };

  // Build the 11kV Distribution Transformer Digital Twin Backdrop
  const buildTransformerDigitalTwin = (scene: THREE.Scene) => {
    const dtrGroup = new THREE.Group();
    transformerGroupRef.current = dtrGroup;
    dtrGroup.position.set(-2.6, -0.2, -1.8);

    const dtrMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.6,
      roughness: 0.4,
    });

    // 1. Main Transformer Tank Body
    const tankGeo = new THREE.BoxGeometry(3.5, 3.2, 2.5);
    const tankMesh = new THREE.Mesh(tankGeo, dtrMat);
    tankMesh.castShadow = true;
    tankMesh.receiveShadow = true;
    dtrGroup.add(tankMesh);

    // 2. Oil Radiator Cooling Fins on Side
    for (let f = -1.2; f <= 1.2; f += 0.3) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.6), dtrMat);
      fin.position.set(f, 0, 1.55);
      dtrGroup.add(fin);
    }

    // 3. Top Conservator Oil Drum
    const drumGeo = new THREE.CylinderGeometry(0.4, 0.4, 2.4, 16);
    const drumMesh = new THREE.Mesh(drumGeo, dtrMat);
    drumMesh.rotation.z = Math.PI / 2;
    drumMesh.position.set(0, 2.0, 0.3);
    dtrGroup.add(drumMesh);

    // 4. Three High-Voltage Ceramic Bushings (R, Y, B phases)
    const bushingMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.2, metalness: 0.3 });
    const terminalMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.95, roughness: 0.1 });
    const phaseColors = [0xef4444, 0xeab308, 0x3b82f6]; // R-Y-B
    [-0.9, 0, 0.9].forEach((bx, idx) => {
      // Fluted ceramic insulator
      for (let ring = 0; ring < 3; ring++) {
        const ringMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - ring * 0.02, 0.22 - ring * 0.02, 0.15, 16), bushingMat);
        ringMesh.position.set(bx, 1.8 + ring * 0.2, -0.6);
        dtrGroup.add(ringMesh);
      }

      // Copper Terminal Stud
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 12), terminalMat);
      stud.position.set(bx, 2.45, -0.6);
      dtrGroup.add(stud);

      // Phase Ring Marker
      const phaseMarker = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.02, 8, 16),
        new THREE.MeshBasicMaterial({ color: phaseColors[idx] })
      );
      phaseMarker.position.set(bx, 2.55, -0.6);
      phaseMarker.rotation.x = Math.PI / 2;
      dtrGroup.add(phaseMarker);
    });

    scene.add(dtrGroup);
  };

  // Build Acoustic Sonic Wave Rings radiating from Sensor Probe
  const buildSonicWaveEmitter = (scene: THREE.Scene) => {
    const waveGeo = new THREE.RingGeometry(0.2, 0.26, 32);
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.position.set(1.8, -0.8, 1.0);
    waveMesh.rotation.x = Math.PI / 2;
    sonicWaveMeshRef.current = waveMesh;
    scene.add(waveMesh);
  };

  // React to Exploded View Slider Updates
  useEffect(() => {
    const exp = explodedPercent / 100.0;
    if (explodedLidRef.current) {
      explodedLidRef.current.position.y = 0.55 + exp * 1.8;
    }
    if (explodedGasketRef.current) {
      explodedGasketRef.current.position.y = 0.42 + exp * 1.2;
    }
    if (explodedBatteryRef.current) {
      explodedBatteryRef.current.position.y = 0.15 + exp * 0.7;
    }
    if (explodedPcbRef.current) {
      explodedPcbRef.current.position.y = 0.15 + exp * 0.35;
    }
  }, [explodedPercent]);

  // React to Transformer Visibility
  useEffect(() => {
    if (transformerGroupRef.current) {
      transformerGroupRef.current.visible = showTransformer;
    }
  }, [showTransformer]);

  // React to Active Harmonic Frequency
  useEffect(() => {
    if (sonicWaveMeshRef.current) {
      const waveMat = sonicWaveMeshRef.current.material as THREE.MeshBasicMaterial;
      if (activeFrequencyHz === 500) {
        waveMat.color.setHex(0xa855f7); // Purple (Winding Fault)
      } else if (activeFrequencyHz === 300) {
        waveMat.color.setHex(0xef4444); // Red/Orange (Core Looseness)
      } else {
        waveMat.color.setHex(0x22c55e); // Green (100Hz Normal)
      }
    }
  }, [activeFrequencyHz]);

  // Mouse Orbit Physics
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - prevMouseRef.current.x;
    const deltaY = e.clientY - prevMouseRef.current.y;
    prevMouseRef.current = { x: e.clientX, y: e.clientY };

    sphericalRef.current.theta -= deltaX * 0.006;
    sphericalRef.current.phi = Math.max(0.1, Math.min(Math.PI / 2 - 0.05, sphericalRef.current.phi - deltaY * 0.006));
    updateCameraPosition();
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    sphericalRef.current.radius = Math.max(3.0, Math.min(15.0, sphericalRef.current.radius + e.deltaY * 0.005));
    updateCameraPosition();
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none overflow-hidden"
    />
  );
}
