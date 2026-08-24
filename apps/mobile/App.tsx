import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, SafeAreaView, Alert } from "react-native";
import { useState, useEffect, useCallback } from "react";
import * as Speech from "expo-speech";
import QRScannerScreen from "./src/screens/QRScannerScreen";
import { initDatabase, getWorkOrders, saveWorkOrders, updateWorkOrderStatus, getUnsyncedCount } from "./src/db/offline";

type Screen = "home" | "scanner" | "sop";

const BACKEND_URL = "http://localhost:8080";

// Fallback mock data (used when backend is unreachable)
const MOCK_WORK_ORDERS = [
  {
    id: "WO-001",
    device_id: "DTR-04D2",
    priority: "CRITICAL",
    description: "Immediate load isolation — THI below 45%, fault code 0x03 detected.",
    sop: "1. Isolate load via LT fuse switch.\n2. Inspect winding connections.\n3. Measure insulation resistance.\n4. Report findings via app.",
    status: "PENDING",
  },
  {
    id: "WO-002",
    device_id: "DTR-1A3F",
    priority: "RED",
    description: "Inspect phase balance and unsanctioned taps — ΔT exceeds 25°C.",
    sop: "1. Check phase currents with clamp meter.\n2. Verify tap position matches label.\n3. Look for unauthorized hook connections.\n4. Photograph any irregularities.",
    status: "PENDING",
  },
  {
    id: "WO-003",
    device_id: "DTR-0E82",
    priority: "AMBER",
    description: "300Hz mechanical core looseness — Check structural clamp bolts and bushings.",
    sop: "1. Visually inspect tank body for cracks.\n2. Torque-check all clamp bolts.\n3. Inspect bushing seals for oil leaks.\n4. Listen for abnormal hum patterns.",
    status: "PENDING",
  },
];

function getPriorityColor(priority: string) {
  switch (priority) {
    case "CRITICAL": return "#ef4444";
    case "RED": return "#f97316";
    case "AMBER": return "#eab308";
    default: return "#64748b";
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [orders, setOrders] = useState<any[]>(MOCK_WORK_ORDERS);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [unsyncedCount, setUnsyncedCount] = useState(0);
  const [dbReady, setDbReady] = useState(false);

  // Initialize SQLite on mount
  useEffect(() => {
    (async () => {
      await initDatabase();
      setDbReady(true);

      // Try to load from local DB first
      const localOrders = await getWorkOrders();
      if (localOrders.length > 0) {
        setOrders(localOrders);
      } else {
        // Seed with mock data
        await saveWorkOrders(MOCK_WORK_ORDERS);
      }

      const count = await getUnsyncedCount();
      setUnsyncedCount(count);

      // Try fetching from backend
      try {
        const res = await fetch(`${BACKEND_URL}/api/health`);
        if (res.ok) {
          setIsOnline(true);
        }
      } catch {
        setIsOnline(false);
      }
    })();
  }, []);

  const playVoiceBriefing = useCallback((text: string) => {
    if (isSpeaking) {
      Speech.stop();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    Speech.speak(text, {
      language: "en-IN",
      pitch: 1.0,
      rate: 0.9,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
    });
  }, [isSpeaking]);

  const handleResolve = useCallback(async (order: any) => {
    Alert.alert("Resolve Work Order", `Mark ${order.device_id} as resolved?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Resolve",
        onPress: async () => {
          await updateWorkOrderStatus(order.id, "RESOLVED");
          const updated = await getWorkOrders();
          setOrders(updated.length > 0 ? updated : orders.filter(o => o.id !== order.id));
          setScreen("home");
          const count = await getUnsyncedCount();
          setUnsyncedCount(count);
        },
      },
    ]);
  }, [orders]);

  const handleQRScanComplete = useCallback((qrData: string) => {
    Alert.alert("Success", `DTR ${qrData} has been bound to the grid slot.`);
    setScreen("home");
  }, []);

  const stats = {
    critical: orders.filter(o => o.priority === "CRITICAL").length,
    red: orders.filter(o => o.priority === "RED").length,
    amber: orders.filter(o => o.priority === "AMBER").length,
  };

  // --- QR Scanner Screen ---
  if (screen === "scanner") {
    return <QRScannerScreen onBack={() => setScreen("home")} onScanComplete={handleQRScanComplete} />;
  }

  // --- SOP Detail Screen ---
  if (screen === "sop" && selectedOrder) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => setScreen("home")}>
            <Text style={styles.backBtn}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Standard Operating Procedure</Text>
        </View>
        <ScrollView style={styles.scrollBody} contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={[styles.card, { borderLeftColor: getPriorityColor(selectedOrder.priority), borderLeftWidth: 4 }]}>
            <Text style={styles.sopDevice}>{selectedOrder.device_id}</Text>
            <View style={[styles.badgeSmall, { backgroundColor: getPriorityColor(selectedOrder.priority) }]}>
              <Text style={styles.badgeText}>{selectedOrder.priority}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Diagnosis</Text>
            <Text style={styles.sopText}>{selectedOrder.description}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Procedure</Text>
            <Text style={styles.sopText}>{selectedOrder.sop}</Text>
          </View>

          <TouchableOpacity
            style={[styles.button, isSpeaking && styles.buttonDanger]}
            onPress={() => playVoiceBriefing(`${selectedOrder.description}. ${selectedOrder.sop}`)}
          >
            <Text style={styles.buttonText}>{isSpeaking ? "⏹ Stop Voice" : "🔊 Play Voice Briefing"}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, { backgroundColor: "#16a34a", marginTop: 10 }]}
            onPress={() => handleResolve(selectedOrder)}
          >
            <Text style={styles.buttonText}>✓ Mark as Resolved</Text>
          </TouchableOpacity>
        </ScrollView>
        <StatusBar style="light" />
      </SafeAreaView>
    );
  }

  // --- Home Screen ---
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerBlock}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.header}>⚡ Lineman Companion</Text>
            <Text style={styles.subheader}>Urja-Drishti Field App</Text>
          </View>
          <View style={styles.statusBadges}>
            <View style={[styles.statusDot, { backgroundColor: isOnline ? "#22c55e" : "#ef4444" }]} />
            <Text style={styles.statusText}>{isOnline ? "Online" : "Offline"}</Text>
            {unsyncedCount > 0 && (
              <View style={styles.syncBadge}>
                <Text style={styles.syncBadgeText}>{unsyncedCount} pending</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <ScrollView style={styles.scrollBody} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { borderTopColor: "#ef4444" }]}>
            <Text style={styles.statNum}>{stats.critical}</Text>
            <Text style={styles.statLabel}>Critical</Text>
          </View>
          <View style={[styles.statCard, { borderTopColor: "#f97316" }]}>
            <Text style={styles.statNum}>{stats.red}</Text>
            <Text style={styles.statLabel}>Red</Text>
          </View>
          <View style={[styles.statCard, { borderTopColor: "#eab308" }]}>
            <Text style={styles.statNum}>{stats.amber}</Text>
            <Text style={styles.statLabel}>Amber</Text>
          </View>
        </View>

        {/* Work Orders */}
        <Text style={styles.sectionTitle}>Active Work Orders</Text>
        {orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>✓ All clear — no active work orders</Text>
          </View>
        ) : (
          orders.map((order) => (
            <TouchableOpacity
              key={order.id}
              style={[styles.card, { borderLeftColor: getPriorityColor(order.priority), borderLeftWidth: 4 }]}
              onPress={() => { setSelectedOrder(order); setScreen("sop"); }}
            >
              <View style={styles.orderHeader}>
                <Text style={styles.orderDevice}>{order.device_id}</Text>
                <View style={[styles.badgeSmall, { backgroundColor: getPriorityColor(order.priority) }]}>
                  <Text style={styles.badgeText}>{order.priority}</Text>
                </View>
              </View>
              <Text style={styles.orderDesc} numberOfLines={2}>{order.description}</Text>
              <Text style={styles.orderCTA}>View SOP →</Text>
            </TouchableOpacity>
          ))
        )}

        {/* Tools */}
        <Text style={styles.sectionTitle}>Tools</Text>
        <TouchableOpacity style={styles.toolButton} onPress={() => setScreen("scanner")}>
          <Text style={styles.toolEmoji}>📸</Text>
          <View>
            <Text style={styles.toolTitle}>QR Hot-Swap Scanner</Text>
            <Text style={styles.toolSub}>Bind replacement DTR to grid slot</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolButton}>
          <Text style={styles.toolEmoji}>🗺️</Text>
          <View>
            <Text style={styles.toolTitle}>Offline Navigation</Text>
            <Text style={styles.toolSub}>GPS route to nearest DTR site</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.toolButton}
          onPress={() => {
            const summary = `You have ${orders.length} active work orders. ${stats.critical} critical, ${stats.red} red, ${stats.amber} amber.`;
            playVoiceBriefing(summary);
          }}
        >
          <Text style={styles.toolEmoji}>🔊</Text>
          <View>
            <Text style={styles.toolTitle}>Voice Summary</Text>
            <Text style={styles.toolSub}>Hands-free briefing of all active orders</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      <StatusBar style="light" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  headerBlock: { paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15, backgroundColor: "#1e293b" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  header: { fontSize: 24, fontWeight: "800", color: "#fff" },
  subheader: { fontSize: 13, color: "#94a3b8", marginTop: 2 },
  statusBadges: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: "#94a3b8", fontSize: 11 },
  syncBadge: { backgroundColor: "#f59e0b", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  syncBadgeText: { color: "#000", fontSize: 10, fontWeight: "700" },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 50, paddingBottom: 15, backgroundColor: "#1e293b" },
  backBtn: { color: "#38bdf8", fontWeight: "600", fontSize: 15, marginRight: 12 },
  topBarTitle: { color: "#fff", fontWeight: "700", fontSize: 17 },
  scrollBody: { flex: 1, paddingHorizontal: 16 },
  statsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, gap: 10 },
  statCard: { flex: 1, backgroundColor: "#1e293b", borderRadius: 10, padding: 14, alignItems: "center", borderTopWidth: 3 },
  statNum: { fontSize: 28, fontWeight: "800", color: "#fff" },
  statLabel: { fontSize: 11, color: "#94a3b8", marginTop: 2, textTransform: "uppercase", letterSpacing: 1 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#e2e8f0", marginTop: 24, marginBottom: 10, marginLeft: 4 },
  card: { backgroundColor: "#1e293b", borderRadius: 12, padding: 16, marginBottom: 12 },
  emptyCard: { backgroundColor: "#1e293b", borderRadius: 12, padding: 24, alignItems: "center" },
  emptyText: { color: "#22c55e", fontSize: 15, fontWeight: "600" },
  orderHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  orderDevice: { fontSize: 16, fontWeight: "700", color: "#38bdf8" },
  badgeSmall: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 11 },
  orderDesc: { fontSize: 13, color: "#cbd5e1", lineHeight: 20 },
  orderCTA: { marginTop: 10, fontSize: 13, color: "#38bdf8", fontWeight: "600" },
  toolButton: { flexDirection: "row", alignItems: "center", backgroundColor: "#1e293b", borderRadius: 12, padding: 16, marginBottom: 10, gap: 14 },
  toolEmoji: { fontSize: 28 },
  toolTitle: { fontSize: 15, fontWeight: "600", color: "#e2e8f0" },
  toolSub: { fontSize: 12, color: "#64748b", marginTop: 2 },
  button: { backgroundColor: "#2563eb", padding: 16, borderRadius: 10, alignItems: "center", marginTop: 16 },
  buttonDanger: { backgroundColor: "#dc2626" },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  sopDevice: { fontSize: 20, fontWeight: "800", color: "#38bdf8" },
  cardTitle: { fontSize: 14, fontWeight: "700", color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 },
  sopText: { fontSize: 14, color: "#cbd5e1", lineHeight: 22 },
});
