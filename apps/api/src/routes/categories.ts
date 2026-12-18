import type { FastifyInstance } from 'fastify';
import { createCategorySchema, updateCategorySchema } from '@iris/shared';
import { prisma } from '../lib/prisma.js';
import { authenticate, getUserHouseholdId } from '../lib/auth.js';

export async function categoryRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/categories', async (request, reply) => {
    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const categories = await prisma.category.findMany({
      where: {
        OR: [
          { scope: 'PERSONAL', userId },
          ...(householdId ? [{ scope: 'SHARED' as const, householdId }] : []),
        ],
      },
      orderBy: [{ scope: 'asc' }, { name: 'asc' }],
    });

    return reply.send({ categories });
  });

  app.post('/categories', async (request, reply) => {
    const parsed = createCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const userId = request.user.sub;
    let householdId: string | null = null;

    if (parsed.data.scope === 'SHARED') {
      householdId = await getUserHouseholdId(userId);
      if (!householdId) {
        return reply
          .status(400)
          .send({ error: 'Crie ou entre em uma casa antes de criar categorias compartilhadas' });
      }
    }

    const category = await prisma.category.create({
      data: {
        scope: parsed.data.scope,
        userId,
        householdId,
        name: parsed.data.name,
        color: parsed.data.color,
        icon: parsed.data.icon,
      },
    });

    return reply.status(201).send({ category });
  });

  app.patch<{ Params: { id: string } }>('/categories/:id', async (request, reply) => {
    const parsed = updateCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const existing = await prisma.category.findUnique({ where: { id: request.params.id } });
    if (!existing) {
      return reply.status(404).send({ error: 'Categoria não encontrada' });
    }

    const canAccess =
      (existing.scope === 'PERSONAL' && existing.userId === userId) ||
      (existing.scope === 'SHARED' && existing.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para alterar esta categoria' });
    }

    const category = await prisma.category.update({
      where: { id: existing.id },
      data: parsed.data,
    });

    return reply.send({ category });
  });

  app.delete<{ Params: { id: string } }>('/categories/:id', async (request, reply) => {
    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const existing = await prisma.category.findUnique({ where: { id: request.params.id } });
    if (!existing) {
      return reply.status(404).send({ error: 'Categoria não encontrada' });
    }

    const canAccess =
      (existing.scope === 'PERSONAL' && existing.userId === userId) ||
      (existing.scope === 'SHARED' && existing.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para remover esta categoria' });
    }

    await prisma.category.delete({ where: { id: existing.id } });
    return reply.status(204).send();
  });
}
