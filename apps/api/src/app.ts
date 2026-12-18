import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { env } from './lib/env.js';
import { authRoutes } from './routes/auth.js';
import { householdRoutes } from './routes/households.js';
import { categoryRoutes } from './routes/categories.js';
import { calendarItemRoutes } from './routes/calendar-items.js';
import { routineRoutes } from './routes/routines.js';
import { timelineRoutes } from './routes/timeline.js';

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
  });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Íris API — Ecossistema Olimpo',
        description: 'API de calendário, blocos de tempo e estruturação de rotina diária.',
        version: '0.1.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: 'iris-api',
    timestamp: new Date().toISOString(),
  }));

  await app.register(authRoutes);
  await app.register(householdRoutes);
  await app.register(categoryRoutes);
  await app.register(calendarItemRoutes);
  await app.register(routineRoutes);
  await app.register(timelineRoutes);

  return app;
}
