import { FastifyInstance } from "fastify";
import { pgPool } from "../db";

export async function transformerRoutes(fastify: FastifyInstance) {
  // GET /api/transformers — List all transformers with latest telemetry snapshot
  fastify.get("/api/transformers", async (request, reply) => {
    const { limit = 100, offset = 0 } = request.query as { limit?: number; offset?: number };

    const result = await pgPool.query(`
      SELECT
        t.id,
        t.device_id,
        t.metadata,
        t.rating_kva,
        t.qr_key,
        ST_Y(t.geom) AS latitude,
        ST_X(t.geom) AS longitude,
        latest.thi_score,
        latest.fault_code,
        latest.confidence,
        latest.h3_ratio,
        latest.h5_ratio,
        latest.delta_t_celsius,
        latest.time AS last_seen
      FROM transformers t
      LEFT JOIN LATERAL (
        SELECT *
        FROM telemetry tel
        WHERE tel.device_id = t.device_id
        ORDER BY tel.time DESC
        LIMIT 1
      ) latest ON TRUE
      ORDER BY t.id
      LIMIT $1 OFFSET $2
    `, [limit, offset]);

    const countResult = await pgPool.query("SELECT COUNT(*) FROM transformers");

    return {
      total: parseInt(countResult.rows[0].count),
      limit,
      offset,
      data: result.rows,
    };
  });

  // GET /api/transformers/:id — Single transformer with metadata + recent telemetry
  fastify.get("/api/transformers/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const transformer = await pgPool.query(`
      SELECT
        id, device_id, metadata, rating_kva, qr_key,
        ST_Y(geom) AS latitude, ST_X(geom) AS longitude
      FROM transformers WHERE id = $1
    `, [id]);

    if (transformer.rows.length === 0) {
      return reply.code(404).send({ error: "Transformer not found" });
    }

    // Last 100 telemetry readings
    const telemetry = await pgPool.query(`
      SELECT time, thi_score, fault_code, confidence, h3_ratio, h5_ratio, delta_t_celsius
      FROM telemetry
      WHERE device_id = $1
      ORDER BY time DESC
      LIMIT 100
    `, [transformer.rows[0].device_id]);

    // Active tickets
    const tickets = await pgPool.query(`
      SELECT id, status, priority, description, created_at, resolved_at
      FROM dispatch_tickets
      WHERE transformer_id = $1
      ORDER BY created_at DESC
      LIMIT 20
    `, [id]);

    return {
      transformer: transformer.rows[0],
      telemetry: telemetry.rows,
      tickets: tickets.rows,
    };
  });
}
