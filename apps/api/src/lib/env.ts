import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(3334),
  HOST: z.string().default('0.0.0.0'),
  JWT_SECRET: z.string().min(8).default('iris-dev-secret-change-in-production'),
  CORS_ORIGIN: z.string().default('*'),
  HESTIA_API_URL: z.string().url().optional(),
});

export const env = envSchema.parse(process.env);
