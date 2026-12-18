import type { FastifyInstance } from 'fastify';
import {
  calculateRoutineStreak,
  createRoutineSchema,
  getTodayLocalDateInTimezone,
  routineCheckinSchema,
  updateRoutineSchema,
} from '@iris/shared';
import { prisma } from '../lib/prisma.js';
import { authenticate, getUserHouseholdId } from '../lib/auth.js';

export async function routineRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/routines', async (request, reply) => {
    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const routines = await prisma.routine.findMany({
      where: {
        OR: [
          { scope: 'PERSONAL', userId },
          ...(householdId ? [{ scope: 'SHARED' as const, householdId }] : []),
        ],
      },
      include: { category: true },
      orderBy: [{ period: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return reply.send({ routines });
  });

  app.post('/routines', async (request, reply) => {
    const parsed = createRoutineSchema.safeParse(request.body);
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
          .send({ error: 'Crie ou entre em uma casa antes de criar rotinas compartilhadas' });
      }
    }

    const routine = await prisma.routine.create({
      data: {
        scope: parsed.data.scope,
        userId,
        householdId,
        categoryId: parsed.data.categoryId ?? null,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        period: parsed.data.period,
        scheduledTime: parsed.data.scheduledTime ?? null,
        durationMinutes: parsed.data.durationMinutes ?? null,
        completionMode: parsed.data.completionMode,
        recurrenceType: parsed.data.recurrenceType,
        recurrenceDaysOfWeek: parsed.data.recurrenceDaysOfWeek,
        recurrenceDayOfMonth: parsed.data.recurrenceDayOfMonth ?? null,
        reminderMinutesBefore: parsed.data.reminderMinutesBefore ?? null,
        sortOrder: parsed.data.sortOrder,
      },
      include: { category: true },
    });

    return reply.status(201).send({ routine });
  });

  app.patch<{ Params: { id: string } }>('/routines/:id', async (request, reply) => {
    const parsed = updateRoutineSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const existing = await prisma.routine.findUnique({ where: { id: request.params.id } });
    if (!existing) {
      return reply.status(404).send({ error: 'Rotina não encontrada' });
    }

    const canAccess =
      (existing.scope === 'PERSONAL' && existing.userId === userId) ||
      (existing.scope === 'SHARED' && existing.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para editar esta rotina' });
    }

    const routine = await prisma.routine.update({
      where: { id: existing.id },
      data: parsed.data,
      include: { category: true },
    });

    return reply.send({ routine });
  });

  app.delete<{ Params: { id: string } }>('/routines/:id', async (request, reply) => {
    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const existing = await prisma.routine.findUnique({ where: { id: request.params.id } });
    if (!existing) {
      return reply.status(404).send({ error: 'Rotina não encontrada' });
    }

    const canAccess =
      (existing.scope === 'PERSONAL' && existing.userId === userId) ||
      (existing.scope === 'SHARED' && existing.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para remover esta rotina' });
    }

    await prisma.routine.delete({ where: { id: existing.id } });
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/routines/:id/checkin', async (request, reply) => {
    const parsed = routineCheckinSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
    }

    const userId = request.user.sub;
    const householdId = await getUserHouseholdId(userId);

    const routine = await prisma.routine.findUnique({ where: { id: request.params.id } });
    if (!routine) {
      return reply.status(404).send({ error: 'Rotina não encontrada' });
    }

    const canAccess =
      (routine.scope === 'PERSONAL' && routine.userId === userId) ||
      (routine.scope === 'SHARED' && routine.householdId === householdId);

    if (!canAccess) {
      return reply.status(403).send({ error: 'Sem permissão para marcar esta rotina' });
    }

    const { localDate, status } = parsed.data;

    if (status === null) {
      if (routine.completionMode === 'SHARED_ONCE') {
        await prisma.routineCheckin.deleteMany({
          where: { routineId: routine.id, localDate },
        });
      } else {
        await prisma.routineCheckin.deleteMany({
          where: { routineId: routine.id, userId, localDate },
        });
      }
      return reply.send({ checkin: null });
    }

    const checkin = await prisma.routineCheckin.upsert({
      where: {
        routineId_userId_localDate: {
          routineId: routine.id,
          userId,
          localDate,
        },
      },
      create: {
        routineId: routine.id,
        userId,
        localDate,
        status,
      },
      update: {
        status,
        completedAt: new Date(),
      },
    });

    return reply.send({ checkin });
  });

  app.get<{ Querystring: { days?: string } }>('/routines/stats', async (request, reply) => {
    const userId = request.user.sub;
    const windowDays = Math.min(365, Math.max(7, Number(request.query.days ?? 30) || 30));

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    const timezone = user?.timezone ?? 'America/Sao_Paulo';
    const todayLocalDate = getTodayLocalDateInTimezone(timezone);
    const householdId = await getUserHouseholdId(userId);

    const routines = await prisma.routine.findMany({
      where: {
        active: true,
        OR: [
          { scope: 'PERSONAL', userId },
          ...(householdId ? [{ scope: 'SHARED' as const, householdId }] : []),
        ],
      },
      include: {
        category: true,
        checkins: true,
      },
      orderBy: [{ period: 'asc' }, { sortOrder: 'asc' }],
    });

    const stats = routines.map((routine) => {
      const relevantCheckins =
        routine.completionMode === 'SHARED_ONCE'
          ? routine.checkins
          : routine.checkins.filter((c) => c.userId === userId);

      const checkinsByDate = new Map<string, 'DONE' | 'SKIPPED'>();
      for (const c of relevantCheckins) {
        const existing = checkinsByDate.get(c.localDate);
        if (!existing || c.status === 'DONE') {
          checkinsByDate.set(c.localDate, c.status);
        }
      }

      const startLocalDate = getTodayLocalDateInTimezone(timezone, routine.createdAt);
      const streak = calculateRoutineStreak(
        {
          recurrenceType: routine.recurrenceType,
          recurrenceDaysOfWeek: routine.recurrenceDaysOfWeek,
          recurrenceDayOfMonth: routine.recurrenceDayOfMonth,
        },
        startLocalDate,
        checkinsByDate,
        todayLocalDate,
        windowDays,
      );

      return {
        routineId: routine.id,
        title: routine.title,
        scope: routine.scope,
        period: routine.period,
        category: routine.category,
        todayStatus: checkinsByDate.get(todayLocalDate) ?? null,
        ...streak,
      };
    });

    return reply.send({ todayLocalDate, windowDays, stats });
  });
}
