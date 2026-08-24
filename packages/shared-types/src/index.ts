import { z } from "zod";

// DTR (Distribution Transformer) Node
export const TransformerSchema = z.object({
  id: z.number(),
  device_id: z.number(),
  metadata: z.record(z.string()).optional(),
  latitude: z.number(),
  longitude: z.number(),
  rating_kva: z.number().min(16).max(250),
  qr_key: z.string(),
  substation_name: z.string().optional(),
});
export type Transformer = z.infer<typeof TransformerSchema>;

// Telemetry Payload
export const TelemetrySchema = z.object({
  time: z.date(),
  device_id: z.number(),
  thi_score: z.number().min(0).max(100),
  fault_code: z.number().min(0).max(15),
  confidence: z.number().min(0).max(100),
  h3_ratio: z.number(),
  h5_ratio: z.number(),
  delta_t_celsius: z.number(),
});
export type Telemetry = z.infer<typeof TelemetrySchema>;

// Dispatch Tickets
export const TicketStatusSchema = z.enum(["PENDING", "DISPATCHED", "RESOLVED"]);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;

export const DispatchTicketSchema = z.object({
  id: z.string().uuid(),
  transformer_id: z.number(),
  status: TicketStatusSchema,
  priority: z.enum(["AMBER", "RED", "CRITICAL"]),
  description: z.string(),
  created_at: z.date(),
  resolved_at: z.date().optional(),
});
export type DispatchTicket = z.infer<typeof DispatchTicketSchema>;

// User Roles & Authentication
export const UserRoleSchema = z.enum([
  "DISCOM_ENGINEER",
  "SUBSTATION_ADMIN",
  "FIELD_LINEMAN",
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(2),
  role: UserRoleSchema,
  phone: z.string().optional(),
  created_at: z.date().optional(),
});
export type User = z.infer<typeof UserSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
