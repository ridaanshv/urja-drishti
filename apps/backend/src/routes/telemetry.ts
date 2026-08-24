import { FastifyInstance } from "fastify";
import { pgPool } from "../db";

export async function telemetryRoutes(fastify: FastifyInstance) {
  // GET /api/telemetry/:deviceId — Paginated time-series history
  fastify.get("/api/telemetry/:deviceId", async (request, reply) => {
    const { deviceId } = request.params as { deviceId: string };
    const {
      limit = 500,
      offset = 0,
      from,
      to,
      bucket,
    } = request.query as {
      limit?: number;
      offset?: number;
      from?: string;  // ISO timestamp
      to?: string;    // ISO timestamp
      bucket?: string; // e.g. "1 hour", "15 minutes" for time_bucket aggregation
    };

    // If bucket is specified, return time-bucketed aggregates (TimescaleDB specific)
    if (bucket) {
      const result = await pgPool.query(`
        SELECT
          time_bucket($1::interval, time) AS bucket_time,
          AVG(thi_score)::int AS avg_thi,
          AVG(h3_ratio)::float AS avg_h3,
          AVG(h5_ratio)::float AS avg_h5,
          AVG(delta_t_celsius)::float AS avg_delta_t,
          MAX(fault_code) AS max_fault,
          COUNT(*) AS sample_count
        FROM telemetry
        WHERE device_id = $2
          AND ($3::timestamptz IS NULL OR time >= $3::timestamptz)
          AND ($4::timestamptz IS NULL OR time <= $4::timestamptz)
        GROUP BY bucket_time
        ORDER BY bucket_time DESC
        LIMIT $5 OFFSET $6
      `, [bucket, deviceId, from || null, to || null, limit, offset]);

      return { bucket, data: result.rows };
    }

    // Raw telemetry
    const result = await pgPool.query(`
      SELECT time, thi_score, fault_code, confidence, h3_ratio, h5_ratio, delta_t_celsius
      FROM telemetry
      WHERE device_id = $1
        AND ($2::timestamptz IS NULL OR time >= $2::timestamptz)
        AND ($3::timestamptz IS NULL OR time <= $3::timestamptz)
      ORDER BY time DESC
      LIMIT $4 OFFSET $5
    `, [deviceId, from || null, to || null, limit, offset]);

    return { data: result.rows };
  });

  // GET /api/telemetry/stats — Aggregate stats across all devices
  fastify.get("/api/telemetry/stats", async (_request, _reply) => {
    const result = await pgPool.query(`
      SELECT
        COUNT(DISTINCT device_id) AS active_devices,
        COUNT(*) AS total_readings,
        AVG(thi_score)::int AS avg_thi,
        MIN(thi_score) AS min_thi,
        AVG(delta_t_celsius)::float AS avg_delta_t,
        MAX(delta_t_celsius) AS max_delta_t
      FROM telemetry
      WHERE time > NOW() - INTERVAL '24 hours'
    `);

    const faultBreakdown = await pgPool.query(`
      SELECT fault_code, COUNT(*) AS count
      FROM telemetry
      WHERE time > NOW() - INTERVAL '24 hours' AND fault_code > 0
      GROUP BY fault_code
      ORDER BY count DESC
    `);

    return {
      last_24h: result.rows[0],
      fault_breakdown: faultBreakdown.rows,
    };
  });
}
