import * as SQLite from "expo-sqlite";

const DB_NAME = "urja_drishti_offline.db";

let db: SQLite.SQLiteDatabase | null = null;

export async function initDatabase(): Promise<void> {
  db = await SQLite.openDatabaseAsync(DB_NAME);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS work_orders (
      id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      priority TEXT NOT NULL,
      description TEXT NOT NULL,
      sop TEXT,
      status TEXT DEFAULT 'PENDING',
      synced INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS telemetry_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id TEXT NOT NULL,
      thi_score INTEGER,
      fault_code INTEGER,
      h3_ratio REAL,
      h5_ratio REAL,
      delta_t REAL,
      timestamp TEXT DEFAULT (datetime('now')),
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS scanned_qr (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      qr_data TEXT NOT NULL,
      old_device_id TEXT,
      new_device_id TEXT,
      scanned_at TEXT DEFAULT (datetime('now')),
      synced INTEGER DEFAULT 0
    );
  `);
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!db) await initDatabase();
  return db!;
}

// --- Work Orders ---

export async function saveWorkOrders(orders: Array<{
  id: string;
  device_id: string;
  priority: string;
  description: string;
  sop: string;
}>): Promise<void> {
  const database = await getDatabase();
  for (const order of orders) {
    await database.runAsync(
      `INSERT OR REPLACE INTO work_orders (id, device_id, priority, description, sop, synced, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, datetime('now'))`,
      [order.id, order.device_id, order.priority, order.description, order.sop]
    );
  }
}

export async function getWorkOrders(): Promise<any[]> {
  const database = await getDatabase();
  return await database.getAllAsync(
    "SELECT * FROM work_orders WHERE status != 'RESOLVED' ORDER BY CASE priority WHEN 'CRITICAL' THEN 1 WHEN 'RED' THEN 2 WHEN 'AMBER' THEN 3 END"
  );
}

export async function updateWorkOrderStatus(id: string, status: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "UPDATE work_orders SET status = ?, synced = 0, updated_at = datetime('now') WHERE id = ?",
    [status, id]
  );
}

// --- Telemetry Cache ---

export async function cacheTelemetry(entry: {
  device_id: string;
  thi_score: number;
  fault_code: number;
  h3_ratio: number;
  h5_ratio: number;
  delta_t: number;
}): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO telemetry_cache (device_id, thi_score, fault_code, h3_ratio, h5_ratio, delta_t)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [entry.device_id, entry.thi_score, entry.fault_code, entry.h3_ratio, entry.h5_ratio, entry.delta_t]
  );
}

export async function getCachedTelemetry(deviceId: string, limit: number = 50): Promise<any[]> {
  const database = await getDatabase();
  return await database.getAllAsync(
    "SELECT * FROM telemetry_cache WHERE device_id = ? ORDER BY timestamp DESC LIMIT ?",
    [deviceId, limit]
  );
}

// --- QR Scans ---

export async function saveQRScan(qrData: string, oldDeviceId?: string, newDeviceId?: string): Promise<void> {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT INTO scanned_qr (qr_data, old_device_id, new_device_id) VALUES (?, ?, ?)",
    [qrData, oldDeviceId || null, newDeviceId || null]
  );
}

// --- Sync ---

export async function getUnsyncedCount(): Promise<number> {
  const database = await getDatabase();
  const orders = await database.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM work_orders WHERE synced = 0"
  );
  const scans = await database.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM scanned_qr WHERE synced = 0"
  );
  return (orders?.count || 0) + (scans?.count || 0);
}

export async function markAllSynced(): Promise<void> {
  const database = await getDatabase();
  await database.runAsync("UPDATE work_orders SET synced = 1 WHERE synced = 0");
  await database.runAsync("UPDATE scanned_qr SET synced = 1 WHERE synced = 0");
  await database.runAsync("UPDATE telemetry_cache SET synced = 1 WHERE synced = 0");
}
