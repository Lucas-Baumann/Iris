import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import {
  DEFAULT_CATEGORY_PRESETS,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@iris/shared';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../lib/auth.js';
import { env } from '../lib/env.js';

interface HestiaLoginResponse {
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

async function tryAuthenticateViaHestia(
  email: string,
  password: string,
): Promise<{ id: string; name: string; email: string } | null> {
  if (!env.HESTIA_API_URL) return null;
  try {
    const res = await fetch(`${env.HESTIA_API_URL.replace(/\/$/, '')}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as HestiaLoginResponse;
    if (data.user?.id && data.user?.email) {
      return {
        id: data.user.id,
        name: data.user.name || email.split('@')[0] || 'Usuário',
        email: data.user.email.toLowerCase(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const { name, email, password, timezone } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.status(409).send({ error: 'E-mail já cadastrado' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        timezone,
        categories: {
          create: DEFAULT_CATEGORY_PRESETS.map((preset) => ({
            scope: 'PERSONAL',
            name: preset.name,
            color: preset.color,
            icon: preset.icon,
          })),
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        timezone: true,
        createdAt: true,
      },
    });

    const token = app.jwt.sign({ sub: user.id, email: user.email }, { expiresIn: '7d' });

    return reply.status(201).send({ user, token });
  });

  app.post('/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const { email, password } = parsed.data;
    let user = await prisma.user.findUnique({ where: { email } });

    // Ponte opcional com conta unificada do Héstia/Olimpo
    const hestiaUser = await tryAuthenticateViaHestia(email, password);
    if (hestiaUser) {
      const passwordHash = await bcrypt.hash(password, 10);
      if (!user) {
        user = await prisma.user.create({
          data: {
            olimpoUserId: hestiaUser.id,
            name: hestiaUser.name,
            email: hestiaUser.email,
            passwordHash,
            timezone: 'America/Sao_Paulo',
            categories: {
              create: DEFAULT_CATEGORY_PRESETS.map((preset) => ({
                scope: 'PERSONAL',
                name: preset.name,
                color: preset.color,
                icon: preset.icon,
              })),
            },
          },
        });
      } else if (!user.olimpoUserId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { olimpoUserId: hestiaUser.id, passwordHash },
        });
      }
    } else {
      if (!user) {
        return reply.status(401).send({ error: 'Credenciais inválidas' });
      }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        return reply.status(401).send({ error: 'Credenciais inválidas' });
      }
    }

    const token = app.jwt.sign({ sub: user.id, email: user.email }, { expiresIn: '7d' });

    return reply.send({
      user: {
        id: user.id,
        olimpoUserId: user.olimpoUserId,
        name: user.name,
        email: user.email,
        timezone: user.timezone,
        createdAt: user.createdAt,
      },
      token,
    });
  });

  app.get('/me', { preHandler: [authenticate] }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.sub },
      select: {
        id: true,
        name: true,
        email: true,
        timezone: true,
        createdAt: true,
        memberships: {
          include: {
            household: {
              select: { id: true, name: true, inviteCode: true },
            },
          },
        },
      },
    });

    if (!user) {
      return reply.status(404).send({ error: 'Usuário não encontrado' });
    }

    return reply.send({ user });
  });

  app.patch('/me', { preHandler: [authenticate] }, async (request, reply) => {
    const parsed = updateProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const user = await prisma.user.update({
      where: { id: request.user.sub },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        timezone: true,
        updatedAt: true,
      },
    });

    return reply.send({ user });
  });
}
