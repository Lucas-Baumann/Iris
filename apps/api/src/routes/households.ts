import type { FastifyInstance } from 'fastify';
import {
  DEFAULT_CATEGORY_PRESETS,
  createHouseholdSchema,
  joinHouseholdSchema,
} from '@iris/shared';
import { prisma } from '../lib/prisma.js';
import { authenticate, generateInviteCode, getUserHouseholdId } from '../lib/auth.js';

export async function householdRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/households/current', async (request, reply) => {
    const householdId = await getUserHouseholdId(request.user.sub);
    if (!householdId) {
      return reply.send({ household: null });
    }

    const household = await prisma.household.findUnique({
      where: { id: householdId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    return reply.send({ household });
  });

  app.post('/households', async (request, reply) => {
    const parsed = createHouseholdSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const existingHouseholdId = await getUserHouseholdId(request.user.sub);
    if (existingHouseholdId) {
      return reply.status(409).send({ error: 'Usuário já pertence a uma casa' });
    }

    const inviteCode = generateInviteCode();

    const household = await prisma.household.create({
      data: {
        name: parsed.data.name,
        inviteCode,
        members: {
          create: {
            userId: request.user.sub,
            role: 'OWNER',
          },
        },
        categories: {
          create: DEFAULT_CATEGORY_PRESETS.filter((p) =>
            ['Casa', 'Lazer', 'Saúde'].includes(p.name),
          ).map((preset) => ({
            scope: 'SHARED',
            userId: request.user.sub,
            name: preset.name,
            color: preset.color,
            icon: preset.icon,
          })),
        },
      },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    return reply.status(201).send({ household });
  });

  app.post('/households/join', async (request, reply) => {
    const parsed = joinHouseholdSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const existingHouseholdId = await getUserHouseholdId(request.user.sub);
    if (existingHouseholdId) {
      return reply.status(409).send({ error: 'Usuário já pertence a uma casa' });
    }

    const household = await prisma.household.findUnique({
      where: { inviteCode: parsed.data.inviteCode },
    });

    if (!household) {
      return reply.status(404).send({ error: 'Código de convite inválido' });
    }

    await prisma.householdMember.create({
      data: {
        householdId: household.id,
        userId: request.user.sub,
        role: 'MEMBER',
      },
    });

    const fullHousehold = await prisma.household.findUnique({
      where: { id: household.id },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    return reply.send({ household: fullHousehold });
  });
}
