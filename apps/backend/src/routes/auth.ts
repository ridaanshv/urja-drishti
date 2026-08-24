import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import bcrypt from "bcryptjs";
import { pgPool } from "../db";
import {
  LoginRequestSchema,
  UserRoleSchema,
} from "@urja-drishti/shared-types";
import { z } from "zod";

const RegisterRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  role: UserRoleSchema.default("DISCOM_ENGINEER"),
  phone: z.string().optional(),
});

export async function authRoutes(fastify: FastifyInstance) {
  // POST /api/auth/register
  fastify.post("/api/auth/register", async (request, reply) => {
    const parseResult = RegisterRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({
        error: "Validation failed",
        details: parseResult.error.errors,
      });
    }

    const { email, password, name, role, phone } = parseResult.data;

    // Check if user already exists
    const existing = await pgPool.query("SELECT id FROM users WHERE email = $1", [email]);
    if (existing.rows.length > 0) {
      return reply.code(409).send({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pgPool.query(
      `INSERT INTO users (email, password_hash, name, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, name, role, phone, created_at`,
      [email, passwordHash, name, role, phone || null]
    );

    const user = result.rows[0];
    const token = fastify.jwt.sign({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return { token, user };
  });

  // POST /api/auth/login
  fastify.post("/api/auth/login", async (request, reply) => {
    const parseResult = LoginRequestSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.code(400).send({
        error: "Invalid email or password format",
        details: parseResult.error.errors,
      });
    }

    const { email, password } = parseResult.data;

    const result = await pgPool.query(
      "SELECT id, email, password_hash, name, role, phone, created_at FROM users WHERE email = $1",
      [email]
    );

    if (result.rows.length === 0) {
      return reply.code(401).send({ error: "Invalid email or password" });
    }

    const userRecord = result.rows[0];
    const passwordMatch = await bcrypt.compare(password, userRecord.password_hash);

    if (!passwordMatch) {
      return reply.code(401).send({ error: "Invalid email or password" });
    }

    const user = {
      id: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      role: userRecord.role,
      phone: userRecord.phone,
      created_at: userRecord.created_at,
    };

    const token = fastify.jwt.sign({
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    return { token, user };
  });

  // GET /api/auth/me (Protected)
  fastify.get(
    "/api/auth/me",
    {
      preHandler: [fastify.authenticate],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const jwtUser = request.user as { id: string };
      const result = await pgPool.query(
        "SELECT id, email, name, role, phone, created_at FROM users WHERE id = $1",
        [jwtUser.id]
      );

      if (result.rows.length === 0) {
        return reply.code(404).send({ error: "User not found" });
      }

      return { user: result.rows[0] };
    }
  );
}
