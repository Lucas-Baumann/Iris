import type { FastifyInstance } from 'fastify';
import {
  createCalendarItemSchema,
  updateCalendarItemSchema,
  upsertCalendarItemOverrideSchema,
} from '@iris/shared';
import { prisma } from '../lib/prisma.js';
import { authenticate, getUserHouseholdId } from '../lib/auth.js';

export async function calendarItemRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/calendar-items', async (request, reply) => {
    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const items = await prisma.calendarItem.findMany({
      where: {
        OR: [
          { scope: 'PERSONAL', userId },
          ...(householdId ? [{ scope: 'SHARED' as const, householdId }] : []),
        ],
      },
      include: {
        category: true,
        overrides: true,
      },
      orderBy: { startAt: 'asc' },
    });

    return reply.send({ items });
  });

  app.post('/calendar-items', async (request, reply) => {
    const parsed = createCalendarItemSchema.safeParse(request.body);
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
          .send({ error: 'Crie ou entre em uma casa antes de criar itens compartilhados' });
      }
    }

    const item = await prisma.calendarItem.create({
      data: {
        scope: parsed.data.scope,
        userId,
        householdId,
        categoryId: parsed.data.categoryId ?? null,
        kind: parsed.data.kind,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        location: parsed.data.location ?? null,
        allDay: parsed.data.allDay,
        startAt: new Date(parsed.data.startAt),
        endAt: new Date(parsed.data.endAt),
        localDate: parsed.data.localDate ?? null,
        recurrenceType: parsed.data.recurrenceType,
        recurrenceInterval: parsed.data.recurrenceInterval,
        recurrenceDaysOfWeek: parsed.data.recurrenceDaysOfWeek,
        recurrenceDayOfMonth: parsed.data.recurrenceDayOfMonth ?? null,
        recurrenceUntil: parsed.data.recurrenceUntil ? new Date(parsed.data.recurrenceUntil) : null,
        reminderMinutesBefore: parsed.data.reminderMinutesBefore ?? null,
      },
      include: {
        category: true,
      },
    });

    return reply.status(201).send({ item });
  });

  app.patch<{ Params: { id: string } }>('/calendar-items/:id', async (request, reply) => {
    const parsed = updateCalendarItemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const existing = await prisma.calendarItem.findUnique({ where: { id: request.params.id } });
    if (!existing) {
      return reply.status(404).send({ error: 'Item não encontrado' });
    }

    const canAccess =
      (existing.scope === 'PERSONAL' && existing.userId === userId) ||
      (existing.scope === 'SHARED' && existing.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para editar este item' });
    }

    const data = parsed.data;
    const item = await prisma.calendarItem.update({
      where: { id: existing.id },
      data: {
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.kind !== undefined ? { kind: data.kind } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.allDay !== undefined ? { allDay: data.allDay } : {}),
        ...(data.startAt !== undefined ? { startAt: new Date(data.startAt) } : {}),
        ...(data.endAt !== undefined ? { endAt: new Date(data.endAt) } : {}),
        ...(data.localDate !== undefined ? { localDate: data.localDate } : {}),
        ...(data.recurrenceType !== undefined ? { recurrenceType: data.recurrenceType } : {}),
        ...(data.recurrenceInterval !== undefined
          ? { recurrenceInterval: data.recurrenceInterval }
          : {}),
        ...(data.recurrenceDaysOfWeek !== undefined
          ? { recurrenceDaysOfWeek: data.recurrenceDaysOfWeek }
          : {}),
        ...(data.recurrenceDayOfMonth !== undefined
          ? { recurrenceDayOfMonth: data.recurrenceDayOfMonth }
          : {}),
        ...(data.recurrenceUntil !== undefined
          ? { recurrenceUntil: data.recurrenceUntil ? new Date(data.recurrenceUntil) : null }
          : {}),
        ...(data.reminderMinutesBefore !== undefined
          ? { reminderMinutesBefore: data.reminderMinutesBefore }
          : {}),
      },
      include: { category: true, overrides: true },
    });

    return reply.send({ item });
  });

  app.delete<{ Params: { id: string } }>('/calendar-items/:id', async (request, reply) => {
    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const existing = await prisma.calendarItem.findUnique({ where: { id: request.params.id } });
    if (!existing) {
      return reply.status(404).send({ error: 'Item não encontrado' });
    }

    const canAccess =
      (existing.scope === 'PERSONAL' && existing.userId === userId) ||
      (existing.scope === 'SHARED' && existing.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para remover este item' });
    }

    await prisma.calendarItem.delete({ where: { id: existing.id } });
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>(
    '/calendar-items/:id/overrides',
    async (request, reply) => {
      const parsed = upsertCalendarItemOverrideSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send({ error: 'Dados inválidos', details: parsed.error.flatten() });
      }

      const userId = request.user.sub;
      const householdId = await getUserHouseholdId(userId);

      const existing = await prisma.calendarItem.findUnique({ where: { id: request.params.id } });
      if (!existing) {
        return reply.status(404).send({ error: 'Item não encontrado' });
      }

      const canAccess =
        (existing.scope === 'PERSONAL' && existing.userId === userId) ||
        (existing.scope === 'SHARED' && existing.householdId === householdId);

      if (!canAccess) {
        return reply.status(403).send({ error: 'Sem permissão para editar este item' });
      }

      const data = parsed.data;
      const override = await prisma.calendarItemOverride.upsert({
        where: {
          calendarItemId_occurrenceDate: {
            calendarItemId: existing.id,
            occurrenceDate: data.occurrenceDate,
          },
        },
        create: {
          calendarItemId: existing.id,
          occurrenceDate: data.occurrenceDate,
          title: data.title ?? null,
          description: data.description ?? null,
          startAt: data.startAt ? new Date(data.startAt) : null,
          endAt: data.endAt ? new Date(data.endAt) : null,
          status: data.status ?? null,
          isCancelled: data.isCancelled ?? false,
        },
        update: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.startAt !== undefined
            ? { startAt: data.startAt ? new Date(data.startAt) : null }
            : {}),
          ...(data.endAt !== undefined
            ? { endAt: data.endAt ? new Date(data.endAt) : null }
            : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.isCancelled !== undefined ? { isCancelled: data.isCancelled } : {}),
        },
      });

      return reply.send({ override });
    },
  );
}
