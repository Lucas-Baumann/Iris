import {
  DEFAULT_CATEGORY_PRESETS,
  addDaysLocalDate,
  calculateRoutineStreak,
  detectTimeConflicts,
  diffDaysLocalDate,
  getTodayLocalDateInTimezone,
  listLocalDatesBetween,
  matchesRecurrence,
  type CheckinStatus,
  type DayPeriod,
  type ItemScope,
  type RecurrenceType,
  type RoutineCompletionMode,
} from '@iris/shared';
import type {
  ApiCategory,
  ApiHousehold,
  ApiUser,
  ProjectedRoutineBlock,
  RoutineStat,
  TimelineItem,
  TimelineResponse,
  TimelineRoutine,
} from './api';

export const DEMO_USER: ApiUser = {
  id: 'demo-user-1',
  olimpoUserId: 'demo-user-1',
  name: 'Lucas',
  email: 'demo@hestia.app',
  timezone: 'America/Sao_Paulo',
};

export const DEMO_HOUSEHOLD: ApiHousehold = {
  id: 'demo-house-1',
  name: 'Nosso Lar',
  inviteCode: 'HST-DEMO26',
  members: [
    {
      id: 'demo-member-1',
      role: 'OWNER',
      user: { id: 'demo-user-1', name: 'Lucas', email: 'demo@hestia.app' },
    },
    {
      id: 'demo-member-2',
      role: 'MEMBER',
      user: { id: 'demo-user-2', name: 'Ana', email: 'ana@hestia.app' },
    },
  ],
};

export const DEMO_CATEGORIES: ApiCategory[] = DEFAULT_CATEGORY_PRESETS.map((p, idx) => ({
  id: `demo-cat-${idx + 1}`,
  scope: 'PERSONAL',
  name: p.name,
  color: p.color,
  icon: p.icon,
}));

interface DemoStoredBlock {
  id: string;
  scope: ItemScope;
  createdByName: string;
  categoryId: string | null;
  title: string;
  startAt: string;
  endAt: string;
  localDate: string;
  recurrenceType: RecurrenceType;
  recurrenceDaysOfWeek: number[];
  recurrenceUntil: string | null;
  reminderMinutesBefore: number | null;
  completedDates: Set<string>;
}

interface DemoStoredRoutine {
  id: string;
  scope: ItemScope;
  categoryId: string | null;
  title: string;
  period: DayPeriod;
  scheduledTime: string | null;
  durationMinutes: number | null;
  completionMode: RoutineCompletionMode;
  recurrenceType: Exclude<RecurrenceType, 'NONE'>;
  recurrenceDaysOfWeek: number[];
  recurrenceUntil: string | null;
  reminderMinutesBefore: number | null;
  createdLocalDate: string;
  checkins: Map<string, CheckinStatus>;
}

let initialized = false;
let demoBlocks: DemoStoredBlock[] = [];
let demoRoutines: DemoStoredRoutine[] = [];

function catByName(name: string): ApiCategory | null {
  return DEMO_CATEGORIES.find((c) => c.name.toLowerCase() === name.toLowerCase()) ?? null;
}

function catById(id: string | null): ApiCategory | null {
  if (!id) return null;
  return DEMO_CATEGORIES.find((c) => c.id === id) ?? null;
}

function formatHHmm(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function ensureInitialized() {
  if (initialized) return;
  initialized = true;

  const today = getTodayLocalDateInTimezone('America/Sao_Paulo');
  const createdStart = addDaysLocalDate(today, -14);

  demoBlocks = [
    {
      id: 'demo-blk-1',
      scope: 'PERSONAL',
      createdByName: 'Lucas',
      categoryId: catByName('Foco')?.id ?? null,
      title: 'Deep Work — Projeto Olimpo',
      startAt: new Date(`${today}T09:00:00`).toISOString(),
      endAt: new Date(`${today}T11:30:00`).toISOString(),
      localDate: today,
      recurrenceType: 'WEEKDAYS',
      recurrenceDaysOfWeek: [],
      recurrenceUntil: null,
      reminderMinutesBefore: 15,
      completedDates: new Set(),
    },
    {
      id: 'demo-blk-2',
      scope: 'PERSONAL',
      createdByName: 'Lucas',
      categoryId: catByName('Alimentação')?.id ?? null,
      title: 'Almoço',
      startAt: new Date(`${today}T12:00:00`).toISOString(),
      endAt: new Date(`${today}T13:00:00`).toISOString(),
      localDate: today,
      recurrenceType: 'DAILY',
      recurrenceDaysOfWeek: [],
      recurrenceUntil: null,
      reminderMinutesBefore: null,
      completedDates: new Set(),
    },
    {
      id: 'demo-blk-3',
      scope: 'SHARED',
      createdByName: 'Ana',
      categoryId: catByName('Família')?.id ?? null,
      title: 'Jantar com a Ana',
      startAt: new Date(`${today}T19:30:00`).toISOString(),
      endAt: new Date(`${today}T21:30:00`).toISOString(),
      localDate: today,
      recurrenceType: 'NONE',
      recurrenceDaysOfWeek: [],
      recurrenceUntil: null,
      reminderMinutesBefore: 30,
      completedDates: new Set(),
    },
  ];

  const waterCheckins = new Map<string, CheckinStatus>();
  const workoutCheckins = new Map<string, CheckinStatus>();
  const trashCheckins = new Map<string, CheckinStatus>();

  for (let i = 1; i <= 6; i++) {
    const d = addDaysLocalDate(today, -i);
    waterCheckins.set(d, i === 3 ? 'SKIPPED' : 'DONE');
    if (i <= 4) workoutCheckins.set(d, 'DONE');
    trashCheckins.set(d, 'DONE');
  }

  demoRoutines = [
    {
      id: 'demo-rot-1',
      scope: 'PERSONAL',
      categoryId: catByName('Treino')?.id ?? null,
      title: 'Treino da Manhã',
      period: 'MORNING',
      scheduledTime: '07:00',
      durationMinutes: 45,
      completionMode: 'PER_USER',
      recurrenceType: 'WEEKDAYS',
      recurrenceDaysOfWeek: [],
      recurrenceUntil: null,
      reminderMinutesBefore: 15,
      createdLocalDate: createdStart,
      checkins: workoutCheckins,
    },
    {
      id: 'demo-rot-2',
      scope: 'SHARED',
      categoryId: catByName('Saúde')?.id ?? null,
      title: 'Beber 2L de água',
      period: 'ANYTIME',
      scheduledTime: null,
      durationMinutes: null,
      completionMode: 'PER_USER',
      recurrenceType: 'DAILY',
      recurrenceDaysOfWeek: [],
      recurrenceUntil: null,
      reminderMinutesBefore: null,
      createdLocalDate: createdStart,
      checkins: waterCheckins,
    },
    {
      id: 'demo-rot-3',
      scope: 'SHARED',
      categoryId: catByName('Casa')?.id ?? null,
      title: 'Tirar o lixo',
      period: 'EVENING',
      scheduledTime: '20:00',
      durationMinutes: 15,
      completionMode: 'SHARED_ONCE',
      recurrenceType: 'WEEKLY',
      recurrenceDaysOfWeek: [1, 3, 5],
      recurrenceUntil: null,
      reminderMinutesBefore: 10,
      createdLocalDate: createdStart,
      checkins: trashCheckins,
    },
    {
      id: 'demo-rot-4',
      scope: 'PERSONAL',
      categoryId: catByName('Estudos')?.id ?? null,
      title: 'Ler 20 minutos',
      period: 'EVENING',
      scheduledTime: null,
      durationMinutes: null,
      completionMode: 'PER_USER',
      recurrenceType: 'DAILY',
      recurrenceDaysOfWeek: [],
      recurrenceUntil: null,
      reminderMinutesBefore: null,
      createdLocalDate: createdStart,
      checkins: new Map(),
    },
  ];
}

// Contas exatamente sincronizadas com Hestia/apps/mobile/src/lib/demo-data.ts
function getHestiaDemoBillsForRange(from: string, to: string): TimelineItem[] {
  const dates = listLocalDatesBetween(from, to);
  const bills: TimelineItem[] = [];
  const hestiaCategory: ApiCategory = {
    id: 'hestia-bill',
    scope: 'SHARED',
    name: 'Héstia · Contas',
    color: '#DC2626',
    icon: 'receipt',
  };

  for (const date of dates) {
    const day = Number(date.slice(8, 10));
    const ym = date.slice(0, 7);
    const addBill = (idSuffix: string, title: string, paid: boolean) => {
      const iso = new Date(`${date}T12:00:00.000Z`).toISOString();
      bills.push({
        occurrenceId: `hestia-expense:demo-${ym}-${idSuffix}`,
        calendarItemId: `demo-${ym}-${idSuffix}`,
        occurrenceDate: date,
        scope: 'SHARED',
        kind: 'REMINDER',
        title,
        description: paid ? 'Conta paga no Héstia Demo' : 'Vencimento de conta no Héstia Demo',
        location: null,
        status: paid ? 'COMPLETED' : 'PENDING',
        allDay: true,
        startAt: iso,
        endAt: iso,
        recurrenceType: 'NONE',
        recurrenceDaysOfWeek: [],
        recurrenceUntil: null,
        reminderMinutesBefore: null,
        source: 'HESTIA',
        category: hestiaCategory,
        hasConflict: false,
      });
    };

    if (day === 10) addBill('1', 'Aluguel · R$ 1.850,00', true);
    if (day === 12) addBill('2', 'Mercado — Assaí Atacadista · R$ 482,40', true);
    if (day === 15) addBill('3', 'Internet Fibra 500Mb · R$ 119,90', false);
    if (day === 22) addBill('4', 'Energia Elétrica · valor pendente', false);
    if (day === 25) addBill('5', 'Água e Saneamento · valor pendente', false);
  }

  return bills;
}

const MS_PER_DAY = 86_400_000;

function assertNoDemoConflict(startAtIso: string, endAtIso: string, excludeId?: string) {
  const newStart = new Date(startAtIso).getTime();
  const newEnd = new Date(endAtIso).getTime();
  if (newEnd <= newStart) return;

  const targetDate = getTodayLocalDateInTimezone('America/Sao_Paulo', new Date(startAtIso));

  for (const b of demoBlocks) {
    if (excludeId && b.id === excludeId) continue;
    const matches = matchesRecurrence(
      {
        recurrenceType: b.recurrenceType,
        recurrenceDaysOfWeek: b.recurrenceDaysOfWeek,
        recurrenceUntilLocalDate: b.recurrenceUntil ? b.recurrenceUntil.slice(0, 10) : null,
      },
      b.localDate,
      targetDate,
    );
    if (!matches) continue;

    const offset = diffDaysLocalDate(b.localDate, targetDate);
    const existStart = new Date(b.startAt).getTime() + offset * MS_PER_DAY;
    const existEnd = new Date(b.endAt).getTime() + offset * MS_PER_DAY;

    if (existStart < newEnd && existEnd > newStart) {
      const origin =
        b.scope === 'SHARED'
          ? b.createdByName === 'Lucas'
            ? 'Casa'
            : `Casa · criado por ${b.createdByName}`
          : 'Pessoal';
      throw new Error(
        `Conflito de horário com "${b.title}" (${formatHHmm(new Date(existStart).toISOString())}–${formatHHmm(
          new Date(existEnd).toISOString(),
        )} · ${origin}). Escolha outro horário.`,
      );
    }
  }
}

export const demoStore = {
  getTimeline(from: string, to: string, scope: 'ALL' | 'PERSONAL' | 'SHARED'): TimelineResponse {
    ensureInitialized();
    const dates = listLocalDatesBetween(from, to);
    const items: TimelineItem[] = [];

    for (const blk of demoBlocks) {
      if (scope !== 'ALL' && blk.scope !== scope) continue;
      for (const date of dates) {
        const matches = matchesRecurrence(
          {
            recurrenceType: blk.recurrenceType,
            recurrenceDaysOfWeek: blk.recurrenceDaysOfWeek,
            recurrenceUntilLocalDate: blk.recurrenceUntil ? blk.recurrenceUntil.slice(0, 10) : null,
          },
          blk.localDate,
          date,
        );
        if (!matches) continue;
        const offset = diffDaysLocalDate(blk.localDate, date);
        const startAt = new Date(new Date(blk.startAt).getTime() + offset * MS_PER_DAY).toISOString();
        const endAt = new Date(new Date(blk.endAt).getTime() + offset * MS_PER_DAY).toISOString();

        items.push({
          occurrenceId: `${blk.id}:${date}`,
          calendarItemId: blk.id,
          occurrenceDate: date,
          scope: blk.scope,
          kind: 'TIME_BLOCK',
          title: blk.title,
          description: null,
          location: null,
          status: blk.completedDates.has(date) ? 'COMPLETED' : 'PENDING',
          allDay: false,
          startAt,
          endAt,
          recurrenceType: blk.recurrenceType,
          recurrenceDaysOfWeek: blk.recurrenceDaysOfWeek,
          recurrenceUntil: blk.recurrenceUntil,
          reminderMinutesBefore: blk.reminderMinutesBefore,
          source: 'IRIS',
          category: catById(blk.categoryId),
          hasConflict: false,
        });
      }
    }

    if (scope !== 'PERSONAL') {
      items.push(...getHestiaDemoBillsForRange(from, to));
    }

    const conflicted = detectTimeConflicts(
      items.map((i) => ({ id: i.occurrenceId, allDay: i.allDay, startAt: i.startAt, endAt: i.endAt })),
    );
    for (const item of items) {
      item.hasConflict = conflicted.has(item.occurrenceId);
    }
    items.sort((a, b) => a.startAt.localeCompare(b.startAt));

    const routines: TimelineRoutine[] = [];
    const projectedRoutineBlocks: ProjectedRoutineBlock[] = [];

    for (const r of demoRoutines) {
      if (scope !== 'ALL' && r.scope !== scope) continue;
      for (const date of dates) {
        const matches = matchesRecurrence(
          {
            recurrenceType: r.recurrenceType,
            recurrenceDaysOfWeek: r.recurrenceDaysOfWeek,
            recurrenceUntilLocalDate: r.recurrenceUntil ? r.recurrenceUntil.slice(0, 10) : null,
          },
          r.createdLocalDate,
          date,
        );
        if (!matches) continue;
        const status = r.checkins.get(date) ?? null;
        const category = catById(r.categoryId);

        routines.push({
          routineId: r.id,
          localDate: date,
          scope: r.scope,
          title: r.title,
          description: null,
          period: r.period,
          scheduledTime: r.scheduledTime,
          durationMinutes: r.durationMinutes,
          completionMode: r.completionMode,
          recurrenceType: r.recurrenceType,
          recurrenceDaysOfWeek: r.recurrenceDaysOfWeek,
          recurrenceUntil: r.recurrenceUntil,
          reminderMinutesBefore: r.reminderMinutesBefore,
          status,
          category,
        });

        if (r.scheduledTime) {
          projectedRoutineBlocks.push({
            routineId: r.id,
            localDate: date,
            scheduledTime: r.scheduledTime,
            durationMinutes: r.durationMinutes ?? 30,
            title: r.title,
            scope: r.scope,
            status,
            category,
          });
        }
      }
    }

    return {
      from,
      to,
      timezone: 'America/Sao_Paulo',
      items,
      routines,
      projectedRoutineBlocks,
    };
  },

  createCalendarItem(payload: {
    scope: ItemScope;
    categoryId?: string | null;
    title: string;
    startAt: string;
    endAt: string;
    recurrenceType?: RecurrenceType;
    recurrenceDaysOfWeek?: number[];
    recurrenceUntil?: string | null;
    reminderMinutesBefore?: number | null;
  }) {
    ensureInitialized();
    assertNoDemoConflict(payload.startAt, payload.endAt);
    const localDate = getTodayLocalDateInTimezone('America/Sao_Paulo', new Date(payload.startAt));
    demoBlocks.push({
      id: `demo-blk-${Date.now()}`,
      scope: payload.scope,
      createdByName: 'Lucas',
      categoryId: payload.categoryId ?? null,
      title: payload.title,
      startAt: payload.startAt,
      endAt: payload.endAt,
      localDate,
      recurrenceType: payload.recurrenceType ?? 'NONE',
      recurrenceDaysOfWeek: payload.recurrenceDaysOfWeek ?? [],
      recurrenceUntil: payload.recurrenceUntil ?? null,
      reminderMinutesBefore: payload.reminderMinutesBefore ?? null,
      completedDates: new Set(),
    });
    return { item: {} };
  },

  updateCalendarItem(
    id: string,
    payload: {
      categoryId?: string | null;
      title?: string;
      startAt?: string;
      endAt?: string;
      recurrenceType?: RecurrenceType;
      recurrenceDaysOfWeek?: number[];
      recurrenceUntil?: string | null;
      reminderMinutesBefore?: number | null;
    },
  ) {
    ensureInitialized();
    const blk = demoBlocks.find((b) => b.id === id);
    if (!blk) throw new Error('Item não encontrado');
    const nextStart = payload.startAt ?? blk.startAt;
    const nextEnd = payload.endAt ?? blk.endAt;
    assertNoDemoConflict(nextStart, nextEnd, id);
    if (payload.categoryId !== undefined) blk.categoryId = payload.categoryId;
    if (payload.title !== undefined) blk.title = payload.title;
    if (payload.startAt !== undefined) {
      blk.startAt = payload.startAt;
      blk.localDate = getTodayLocalDateInTimezone('America/Sao_Paulo', new Date(payload.startAt));
    }
    if (payload.endAt !== undefined) blk.endAt = payload.endAt;
    if (payload.recurrenceType !== undefined) blk.recurrenceType = payload.recurrenceType;
    if (payload.recurrenceDaysOfWeek !== undefined)
      blk.recurrenceDaysOfWeek = payload.recurrenceDaysOfWeek;
    if (payload.recurrenceUntil !== undefined) blk.recurrenceUntil = payload.recurrenceUntil;
    if (payload.reminderMinutesBefore !== undefined)
      blk.reminderMinutesBefore = payload.reminderMinutesBefore;
    return { item: blk };
  },

  deleteCalendarItem(id: string) {
    ensureInitialized();
    demoBlocks = demoBlocks.filter((b) => b.id !== id);
  },

  toggleBlockOccurrence(id: string, occurrenceDate: string, status?: string | null) {
    ensureInitialized();
    const blk = demoBlocks.find((b) => b.id === id);
    if (!blk) return { override: {} };
    if (status === 'COMPLETED') blk.completedDates.add(occurrenceDate);
    else blk.completedDates.delete(occurrenceDate);
    return { override: {} };
  },

  createRoutine(payload: {
    scope: ItemScope;
    categoryId?: string | null;
    title: string;
    period: DayPeriod;
    scheduledTime?: string | null;
    durationMinutes?: number | null;
    completionMode?: RoutineCompletionMode;
    recurrenceType: Exclude<RecurrenceType, 'NONE'>;
    recurrenceDaysOfWeek?: number[];
    recurrenceUntil?: string | null;
    reminderMinutesBefore?: number | null;
  }) {
    ensureInitialized();
    const today = getTodayLocalDateInTimezone('America/Sao_Paulo');
    demoRoutines.push({
      id: `demo-rot-${Date.now()}`,
      scope: payload.scope,
      categoryId: payload.categoryId ?? null,
      title: payload.title,
      period: payload.period,
      scheduledTime: payload.scheduledTime ?? null,
      durationMinutes: payload.durationMinutes ?? null,
      completionMode: payload.completionMode ?? 'PER_USER',
      recurrenceType: payload.recurrenceType,
      recurrenceDaysOfWeek: payload.recurrenceDaysOfWeek ?? [],
      recurrenceUntil: payload.recurrenceUntil ?? null,
      reminderMinutesBefore: payload.reminderMinutesBefore ?? null,
      createdLocalDate: today,
      checkins: new Map(),
    });
    return { routine: {} };
  },

  updateRoutine(
    id: string,
    payload: {
      categoryId?: string | null;
      title?: string;
      period?: DayPeriod;
      scheduledTime?: string | null;
      durationMinutes?: number | null;
      completionMode?: RoutineCompletionMode;
      recurrenceType?: Exclude<RecurrenceType, 'NONE'>;
      recurrenceDaysOfWeek?: number[];
      recurrenceUntil?: string | null;
      reminderMinutesBefore?: number | null;
    },
  ) {
    ensureInitialized();
    const r = demoRoutines.find((x) => x.id === id);
    if (!r) throw new Error('Rotina não encontrada');
    if (payload.categoryId !== undefined) r.categoryId = payload.categoryId;
    if (payload.title !== undefined) r.title = payload.title;
    if (payload.period !== undefined) r.period = payload.period;
    if (payload.scheduledTime !== undefined) r.scheduledTime = payload.scheduledTime;
    if (payload.durationMinutes !== undefined) r.durationMinutes = payload.durationMinutes;
    if (payload.completionMode !== undefined) r.completionMode = payload.completionMode;
    if (payload.recurrenceType !== undefined) r.recurrenceType = payload.recurrenceType;
    if (payload.recurrenceDaysOfWeek !== undefined)
      r.recurrenceDaysOfWeek = payload.recurrenceDaysOfWeek;
    if (payload.recurrenceUntil !== undefined) r.recurrenceUntil = payload.recurrenceUntil;
    if (payload.reminderMinutesBefore !== undefined)
      r.reminderMinutesBefore = payload.reminderMinutesBefore;
    return { routine: r };
  },

  deleteRoutine(id: string) {
    ensureInitialized();
    demoRoutines = demoRoutines.filter((r) => r.id !== id);
  },

  checkinRoutine(id: string, localDate: string, status: CheckinStatus | null) {
    ensureInitialized();
    const r = demoRoutines.find((x) => x.id === id);
    if (!r) return { checkin: null };
    if (status === null) r.checkins.delete(localDate);
    else r.checkins.set(localDate, status);
    return { checkin: status ? { localDate, status } : null };
  },

  getRoutineStats(days = 30): { todayLocalDate: string; windowDays: number; stats: RoutineStat[] } {
    ensureInitialized();
    const todayLocalDate = getTodayLocalDateInTimezone('America/Sao_Paulo');
    const stats: RoutineStat[] = demoRoutines.map((r) => {
      const streak = calculateRoutineStreak(
        {
          recurrenceType: r.recurrenceType,
          recurrenceDaysOfWeek: r.recurrenceDaysOfWeek,
          recurrenceUntilLocalDate: r.recurrenceUntil ? r.recurrenceUntil.slice(0, 10) : null,
        },
        r.createdLocalDate,
        r.checkins,
        todayLocalDate,
        days,
      );
      return {
        routineId: r.id,
        title: r.title,
        scope: r.scope,
        period: r.period,
        scheduledTime: r.scheduledTime,
        durationMinutes: r.durationMinutes,
        completionMode: r.completionMode,
        recurrenceType: r.recurrenceType,
        recurrenceDaysOfWeek: r.recurrenceDaysOfWeek,
        recurrenceUntil: r.recurrenceUntil,
        reminderMinutesBefore: r.reminderMinutesBefore,
        category: catById(r.categoryId),
        todayStatus: r.checkins.get(todayLocalDate) ?? null,
        ...streak,
      };
    });
    return { todayLocalDate, windowDays: days, stats };
  },
};
