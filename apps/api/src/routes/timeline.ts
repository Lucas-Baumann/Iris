import type { FastifyInstance } from 'fastify';
import {
  detectTimeConflicts,
  diffDaysLocalDate,
  getTodayLocalDateInTimezone,
  listLocalDatesBetween,
  matchesRecurrence,
  timelineQuerySchema,
} from '@iris/shared';
import { prisma } from '../lib/prisma.js';
import { authenticate, getUserHouseholdId } from '../lib/auth.js';

const MS_PER_DAY = 86_400_000;

export async function timelineRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);

  app.get('/timeline', async (request, reply) => {
    const parsed = timelineQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'Parâmetros inválidos', details: parsed.error.flatten() });
    }

    const { from, to, scope } = parsed.data;
    const spanDays = diffDaysLocalDate(from, to);
    if (spanDays < 0 || spanDays > 42) {
      return reply
        .status(400)
        .send({ error: 'O intervalo entre from e to deve ser de 0 até 42 dias' });
    }

    const userId = request.user.sub;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    const timezone = user?.timezone ?? 'America/Sao_Paulo';
    const householdId = await getUserHouseholdId(userId);

    const scopeWhere =
      scope === 'PERSONAL'
        ? [{ scope: 'PERSONAL' as const, userId }]
        : scope === 'SHARED'
          ? householdId
            ? [{ scope: 'SHARED' as const, householdId }]
            : []
          : [
              { scope: 'PERSONAL' as const, userId },
              ...(householdId ? [{ scope: 'SHARED' as const, householdId }] : []),
            ];

    if (scopeWhere.length === 0) {
      return reply.send({
        from,
        to,
        timezone,
        items: [],
        routines: [],
        projectedRoutineBlocks: [],
      });
    }

    const dates = listLocalDatesBetween(from, to);

    const [rawItems, rawRoutines] = await Promise.all([
      prisma.calendarItem.findMany({
        where: { OR: scopeWhere },
        include: { category: true, overrides: true },
      }),
      prisma.routine.findMany({
        where: { active: true, OR: scopeWhere },
        include: {
          category: true,
          checkins: {
            where: { localDate: { gte: from, lte: to } },
          },
        },
        orderBy: [{ period: 'asc' }, { sortOrder: 'asc' }],
      }),
    ]);

    const expandedItems: Array<{
      occurrenceId: string;
      calendarItemId: string;
      occurrenceDate: string;
      scope: string;
      kind: string;
      title: string;
      description: string | null;
      location: string | null;
      status: string;
      allDay: boolean;
      startAt: string;
      endAt: string;
      recurrenceType: string;
      reminderMinutesBefore: number | null;
      source: string;
      category: typeof rawItems[number]['category'];
      hasConflict: boolean;
    }> = [];

    for (const item of rawItems) {
      const startLocalDate = item.localDate ?? getTodayLocalDateInTimezone(timezone, item.startAt);
      const untilLocalDate = item.recurrenceUntil
        ? getTodayLocalDateInTimezone(timezone, item.recurrenceUntil)
        : null;

      const overridesByDate = new Map(item.overrides.map((o) => [o.occurrenceDate, o]));

      for (const date of dates) {
        const matches = matchesRecurrence(
          {
            recurrenceType: item.recurrenceType,
            recurrenceInterval: item.recurrenceInterval,
            recurrenceDaysOfWeek: item.recurrenceDaysOfWeek,
            recurrenceDayOfMonth: item.recurrenceDayOfMonth,
            recurrenceUntilLocalDate: untilLocalDate,
          },
          startLocalDate,
          date,
        );

        if (!matches) continue;

        const override = overridesByDate.get(date);
        if (override?.isCancelled) continue;

        const offsetDays = diffDaysLocalDate(startLocalDate, date);
        const startAt = override?.startAt
          ? override.startAt
          : new Date(item.startAt.getTime() + offsetDays * MS_PER_DAY);
        const endAt = override?.endAt
          ? override.endAt
          : new Date(item.endAt.getTime() + offsetDays * MS_PER_DAY);

        expandedItems.push({
          occurrenceId: `${item.id}:${date}`,
          calendarItemId: item.id,
          occurrenceDate: date,
          scope: item.scope,
          kind: item.kind,
          title: override?.title ?? item.title,
          description: override?.description ?? item.description,
          location: item.location,
          status: override?.status ?? item.status,
          allDay: item.allDay,
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
          recurrenceType: item.recurrenceType,
          reminderMinutesBefore: item.reminderMinutesBefore,
          source: item.source,
          category: item.category,
          hasConflict: false,
        });
      }
    }

    const conflictedIds = detectTimeConflicts(
      expandedItems.map((i) => ({
        id: i.occurrenceId,
        allDay: i.allDay,
        startAt: i.startAt,
        endAt: i.endAt,
      })),
    );

    for (const item of expandedItems) {
      item.hasConflict = conflictedIds.has(item.occurrenceId);
    }

    expandedItems.sort((a, b) => a.startAt.localeCompare(b.startAt));

    const routineOccurrences: Array<{
      routineId: string;
      localDate: string;
      scope: string;
      title: string;
      description: string | null;
      period: string;
      scheduledTime: string | null;
      durationMinutes: number | null;
      completionMode: string;
      status: 'DONE' | 'SKIPPED' | null;
      category: typeof rawRoutines[number]['category'];
    }> = [];

    const projectedRoutineBlocks: Array<{
      routineId: string;
      localDate: string;
      scheduledTime: string;
      durationMinutes: number;
      title: string;
      scope: string;
      status: 'DONE' | 'SKIPPED' | null;
      category: typeof rawRoutines[number]['category'];
    }> = [];

    for (const routine of rawRoutines) {
      const startLocalDate = getTodayLocalDateInTimezone(timezone, routine.createdAt);

      for (const date of dates) {
        const matches = matchesRecurrence(
          {
            recurrenceType: routine.recurrenceType,
            recurrenceDaysOfWeek: routine.recurrenceDaysOfWeek,
            recurrenceDayOfMonth: routine.recurrenceDayOfMonth,
          },
          startLocalDate,
          date,
        );

        if (!matches) continue;

        const matchingCheckins =
          routine.completionMode === 'SHARED_ONCE'
            ? routine.checkins.filter((c) => c.localDate === date)
            : routine.checkins.filter((c) => c.localDate === date && c.userId === userId);

        const checkinStatus: 'DONE' | 'SKIPPED' | null = matchingCheckins.some(
          (c) => c.status === 'DONE',
        )
          ? 'DONE'
          : matchingCheckins.some((c) => c.status === 'SKIPPED')
            ? 'SKIPPED'
            : null;

        routineOccurrences.push({
          routineId: routine.id,
          localDate: date,
          scope: routine.scope,
          title: routine.title,
          description: routine.description,
          period: routine.period,
          scheduledTime: routine.scheduledTime,
          durationMinutes: routine.durationMinutes,
          completionMode: routine.completionMode,
          status: checkinStatus,
          category: routine.category,
        });

        // Regra confirmada: rotinas com scheduledTime também são projetadas na grade horária
        if (routine.scheduledTime) {
          projectedRoutineBlocks.push({
            routineId: routine.id,
            localDate: date,
            scheduledTime: routine.scheduledTime,
            durationMinutes: routine.durationMinutes ?? 30,
            title: routine.title,
            scope: routine.scope,
            status: checkinStatus,
            category: routine.category,
          });
        }
      }
    }

    return reply.send({
      from,
      to,
      timezone,
      items: expandedItems,
      routines: routineOccurrences,
      projectedRoutineBlocks,
    });
  });
}
