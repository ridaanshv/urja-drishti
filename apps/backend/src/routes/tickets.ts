import { FastifyInstance } from "fastify";
import { pgPool } from "../db";

export async function ticketRoutes(fastify: FastifyInstance) {
  // GET /api/tickets — List tickets with optional filters
  fastify.get("/api/tickets", async (request, reply) => {
    const {
      status,
      priority,
      limit = 50,
      offset = 0,
    } = request.query as {
      status?: string;
      priority?: string;
      limit?: number;
      offset?: number;
    };

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (status) {
      conditions.push(`dt.status = $${paramIndex++}`);
      params.push(status);
    }
    if (priority) {
      conditions.push(`dt.priority = $${paramIndex++}`);
      params.push(priority);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pgPool.query(`
      SELECT
        dt.id,
        dt.transformer_id,
        t.device_id,
        dt.status,
        dt.priority,
        dt.description,
        dt.created_at,
        dt.resolved_at
      FROM dispatch_tickets dt
      JOIN transformers t ON t.id = dt.transformer_id
      ${whereClause}
      ORDER BY
        CASE dt.priority
          WHEN 'CRITICAL' THEN 1
          WHEN 'RED' THEN 2
          WHEN 'AMBER' THEN 3
        END,
        dt.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `, [...params, limit, offset]);

    const countResult = await pgPool.query(
      `SELECT COUNT(*) FROM dispatch_tickets dt ${whereClause}`,
      params
    );

    return {
      total: parseInt(countResult.rows[0].count),
      data: result.rows,
    };
  });

  // PATCH /api/tickets/:id — Update ticket status
  fastify.patch("/api/tickets/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const { status } = request.body as { status: string };

    const validStatuses = ["PENDING", "DISPATCHED", "RESOLVED"];
    if (!validStatuses.includes(status)) {
      return reply.code(400).send({
        error: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const resolvedAt = status === "RESOLVED" ? new Date() : null;

    const result = await pgPool.query(
      `UPDATE dispatch_tickets
       SET status = $1, resolved_at = $2
       WHERE id = $3
       RETURNING *`,
      [status, resolvedAt, id]
    );

    if (result.rows.length === 0) {
      return reply.code(404).send({ error: "Ticket not found" });
    }

    return { success: true, ticket: result.rows[0] };
  });

  // GET /api/tickets/summary — Dashboard-level ticket counts
  fastify.get("/api/tickets/summary", async (_request, _reply) => {
    const result = await pgPool.query(`
      SELECT
        priority,
        status,
        COUNT(*) AS count
      FROM dispatch_tickets
      GROUP BY priority, status
      ORDER BY priority, status
    `);

    const pending = result.rows.filter(r => r.status === "PENDING");
    const dispatched = result.rows.filter(r => r.status === "DISPATCHED");
    const resolved = result.rows.filter(r => r.status === "RESOLVED");

    return {
      pending: Object.fromEntries(pending.map(r => [r.priority, parseInt(r.count)])),
      dispatched: Object.fromEntries(dispatched.map(r => [r.priority, parseInt(r.count)])),
      resolved: Object.fromEntries(resolved.map(r => [r.priority, parseInt(r.count)])),
      total: result.rows.reduce((sum, r) => sum + parseInt(r.count), 0),
    };
  });
}
