import Fastify, { FastifyRequest, FastifyReply } from "fastify";
import websocket from "@fastify/websocket";
import fastifyJwt from "@fastify/jwt";
import { decodePayload } from "./services/codec";
import { processTelemetry } from "./services/telemetry";
import { transformerRoutes } from "./routes/transformers";
import { telemetryRoutes } from "./routes/telemetry";
import { ticketRoutes } from "./routes/tickets";
import { authRoutes } from "./routes/auth";
import { aiRoutes } from "./routes/ai";
import { redis } from "./db";

// Extend Fastify types for JWT authentication
declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const fastify = Fastify({ logger: true });

// --- Plugins ---
fastify.register(websocket);
fastify.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || "urja-drishti-jwt-super-secret-key-2026",
});

// Decorate with authenticate preHandler hook
fastify.decorate("authenticate", async function (request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.code(401).send({ error: "Unauthorized: Invalid or missing token" });
  }
});

// --- REST API Routes ---
fastify.register(authRoutes);
fastify.register(transformerRoutes);
fastify.register(telemetryRoutes);
fastify.register(ticketRoutes);
fastify.register(aiRoutes);

// --- Health Check ---
fastify.get("/api/health", async () => {
  return { status: "ok", uptime: process.uptime() };
});

// --- Ingestion Webhook (LoRaWAN LNS / ChirpStack) ---
fastify.post("/api/ingest", async (request, reply) => {
  const { payload } = request.body as { payload: string };
  if (!payload) {
    return reply.code(400).send({ error: "Missing payload" });
  }

  try {
    const decoded = decodePayload(payload);
    const telemetry = {
      ...decoded,
      time: new Date(),
    };

    await processTelemetry(telemetry);

    return { success: true };
  } catch (err: any) {
    fastify.log.error(err);
    return reply.code(400).send({ error: err.message });
  }
});

// --- WebSocket for Live Telemetry ---
fastify.register(async function (fastify) {
  fastify.get("/ws", { websocket: true }, (connection, req) => {
    fastify.log.info("Client connected to WebSocket");

    const sub = redis.duplicate();
    sub.subscribe("live_telemetry", "live_tickets");

    sub.on("message", (channel, message) => {
      connection.socket.send(JSON.stringify({ channel, data: JSON.parse(message) }));
    });

    connection.socket.on("close", () => {
      fastify.log.info("Client disconnected");
      sub.quit();
    });
  });
});

// --- Start ---
const start = async () => {
  try {
    const port = parseInt(process.env.PORT || "8080");
    await fastify.listen({ port, host: "0.0.0.0" });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
