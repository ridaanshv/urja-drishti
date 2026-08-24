import { useState, useCallback } from "react";
import { CameraView, useCameraPermissions, BarcodeScanningResult } from "expo-camera";
import { StyleSheet, Text, View, TouchableOpacity, Alert, Vibration } from "react-native";
import { saveQRScan } from "../db/offline";

interface QRScannerScreenProps {
  onBack: () => void;
  onScanComplete: (data: string) => void;
}

export default function QRScannerScreen({ onBack, onScanComplete }: QRScannerScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [lastScan, setLastScan] = useState<string | null>(null);

  const handleBarCodeScanned = useCallback(async (result: BarcodeScanningResult) => {
    if (scanned) return;

    setScanned(true);
    Vibration.vibrate(200);

    const qrData = result.data;
    setLastScan(qrData);

    // Save to offline database
    await saveQRScan(qrData);

    Alert.alert(
      "QR Code Scanned",
      `DTR QR Key: ${qrData}\n\nBind this unit to the grid slot?`,
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => setScanned(false),
        },
        {
          text: "Confirm Bind",
          onPress: () => {
            onScanComplete(qrData);
          },
        },
      ]
    );
  }, [scanned, onScanComplete]);

  if (!permission) {
    return <View style={styles.container}><Text style={styles.text}>Requesting camera permission...</Text></View>;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Camera permission is required for QR scanning</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>QR Hot-Swap Scanner</Text>
      </View>

      {/* Camera */}
      <View style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        >
          {/* Scan frame overlay */}
          <View style={styles.overlay}>
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
          </View>
        </CameraView>
      </View>

      {/* Bottom info */}
      <View style={styles.bottomBar}>
        {lastScan ? (
          <View style={styles.lastScanCard}>
            <Text style={styles.lastScanLabel}>Last Scanned</Text>
            <Text style={styles.lastScanData}>{lastScan}</Text>
            <TouchableOpacity
              style={styles.rescanButton}
              onPress={() => setScanned(false)}
            >
              <Text style={styles.rescanText}>Scan Again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.instructions}>
            Point camera at transformer QR code to bind replacement unit
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15, backgroundColor: "#1e293b" },
  backBtn: { color: "#38bdf8", fontWeight: "600", fontSize: 15, marginRight: 12 },
  topBarTitle: { color: "#fff", fontWeight: "700", fontSize: 17 },
  text: { color: "#e2e8f0", fontSize: 15, textAlign: "center", padding: 20 },
  button: { backgroundColor: "#2563eb", padding: 15, borderRadius: 8, alignItems: "center", marginHorizontal: 40 },
  buttonText: { color: "#fff", fontWeight: "700" },
  cameraContainer: { flex: 1, overflow: "hidden" },
  camera: { flex: 1 },
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.4)" },
  scanFrame: { width: 260, height: 260, position: "relative" },
  corner: { position: "absolute", width: 35, height: 35, borderColor: "#38bdf8", borderWidth: 3 },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
  bottomBar: { padding: 20, backgroundColor: "#1e293b" },
  instructions: { color: "#94a3b8", fontSize: 14, textAlign: "center" },
  lastScanCard: { backgroundColor: "#0f172a", borderRadius: 10, padding: 16 },
  lastScanLabel: { color: "#64748b", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 },
  lastScanData: { color: "#38bdf8", fontSize: 18, fontWeight: "700", marginTop: 4, fontFamily: "monospace" },
  rescanButton: { marginTop: 12, backgroundColor: "#2563eb", padding: 12, borderRadius: 8, alignItems: "center" },
  rescanText: { color: "#fff", fontWeight: "600" },
});
