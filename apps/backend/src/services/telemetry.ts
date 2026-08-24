import { Telemetry } from "@urja-drishti/shared-types";
import { pgPool, redis } from "../db";
import { evaluateDispatchRules } from "./dispatch";

export async function processTelemetry(telemetry: Telemetry) {
  // 1. Get transformer ID from device_id
  const res = await pgPool.query('SELECT id FROM transformers WHERE device_id = $1', [telemetry.device_id]);
  
  let transformerId = null;
  if (res.rows.length === 0) {
    // For demo purposes, we will auto-provision a dummy transformer if it doesn't exist
    // so the pipeline works without manual database seeding.
    const insertRes = await pgPool.query(
      'INSERT INTO transformers (device_id, rating_kva, qr_key) VALUES ($1, $2, $3) RETURNING id',
      [telemetry.device_id, 100, `AUTO-QR-${telemetry.device_id}`]
    );
    transformerId = insertRes.rows[0].id;
  } else {
    transformerId = res.rows[0].id;
  }

  // 2. Insert into TimescaleDB
  await pgPool.query(
    `INSERT INTO telemetry (time, device_id, thi_score, fault_code, confidence, h3_ratio, h5_ratio, delta_t_celsius)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      telemetry.time,
      telemetry.device_id,
      telemetry.thi_score,
      telemetry.fault_code,
      telemetry.confidence,
      telemetry.h3_ratio,
      telemetry.h5_ratio,
      telemetry.delta_t_celsius
    ]
  );

  // 3. Publish to Redis for live WebSockets
  await redis.publish("live_telemetry", JSON.stringify(telemetry));

  // 4. Evaluate dispatch rules
  const ticket = evaluateDispatchRules(telemetry, transformerId);
  if (ticket) {
    await pgPool.query(
      `INSERT INTO dispatch_tickets (id, transformer_id, status, priority, description, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ticket.id, ticket.transformer_id, ticket.status, ticket.priority, ticket.description, ticket.created_at]
    );
    // Publish ticket to Redis as well
    await redis.publish("live_tickets", JSON.stringify(ticket));
  }
}
