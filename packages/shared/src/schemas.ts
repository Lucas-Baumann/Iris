import { z } from 'zod';

export const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD');

export const scheduledTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário deve estar no formato HH:mm');

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Cor deve estar no formato hexadecimal #RRGGBB');

export const itemScopeSchema = z.enum(['PERSONAL', 'SHARED']);
export const calendarItemKindSchema = z.enum(['TIME_BLOCK', 'EVENT', 'REMINDER']);
export const calendarItemStatusSchema = z.enum(['PENDING', 'COMPLETED', 'CANCELLED']);
export const recurrenceTypeSchema = z.enum(['NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY']);
export const dayPeriodSchema = z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME']);
export const routineCompletionModeSchema = z.enum(['PER_USER', 'SHARED_ONCE']);
export const checkinStatusSchema = z.enum(['DONE', 'SKIPPED']);
export const itemSourceSchema = z.enum([
  'IRIS',
  'HESTIA',
  'APOLO',
  'GOOGLE_CALENDAR',
  'APPLE_CALENDAR',
  'ICS_IMPORT',
]);

// Auth
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
  timezone: z.string().trim().min(2).max(64).default('America/Sao_Paulo'),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
});

// Household
export const createHouseholdSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const joinHouseholdSchema = z.object({
  inviteCode: z.string().trim().min(4).max(32).toUpperCase(),
});

// Category
export const createCategorySchema = z.object({
  scope: itemScopeSchema.default('PERSONAL'),
  name: z.string().trim().min(1).max(50),
  color: hexColorSchema.default('#0EA5E9'),
  icon: z.string().trim().min(1).max(40).default('calendar'),
});

export const updateCategorySchema = createCategorySchema.partial().omit({ scope: true });

// CalendarItem
export const createCalendarItemSchema = z
  .object({
    scope: itemScopeSchema.default('PERSONAL'),
    categoryId: z.string().uuid().nullable().optional(),
    kind: calendarItemKindSchema.default('TIME_BLOCK'),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(2000).nullable().optional(),
    location: z.string().trim().max(200).nullable().optional(),
    allDay: z.boolean().default(false),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    localDate: localDateSchema.nullable().optional(),
    recurrenceType: recurrenceTypeSchema.default('NONE'),
    recurrenceInterval: z.number().int().min(1).max(365).default(1),
    recurrenceDaysOfWeek: z.array(z.number().int().min(0).max(6)).default([]),
    recurrenceDayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
    recurrenceUntil: z.string().datetime().nullable().optional(),
    reminderMinutesBefore: z.number().int().min(0).max(10080).nullable().optional(),
  })
  .refine((data) => new Date(data.endAt).getTime() >= new Date(data.startAt).getTime(), {
    message: 'endAt deve ser igual ou posterior a startAt',
    path: ['endAt'],
  });

export const updateCalendarItemSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  kind: calendarItemKindSchema.optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  location: z.string().trim().max(200).nullable().optional(),
  status: calendarItemStatusSchema.optional(),
  allDay: z.boolean().optional(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  localDate: localDateSchema.nullable().optional(),
  recurrenceType: recurrenceTypeSchema.optional(),
  recurrenceInterval: z.number().int().min(1).max(365).optional(),
  recurrenceDaysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  recurrenceDayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
  recurrenceUntil: z.string().datetime().nullable().optional(),
  reminderMinutesBefore: z.number().int().min(0).max(10080).nullable().optional(),
});

export const upsertCalendarItemOverrideSchema = z.object({
  occurrenceDate: localDateSchema,
  title: z.string().trim().min(1).max(160).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  startAt: z.string().datetime().nullable().optional(),
  endAt: z.string().datetime().nullable().optional(),
  status: calendarItemStatusSchema.nullable().optional(),
  isCancelled: z.boolean().optional(),
});

// Routine
export const createRoutineSchema = z.object({
  scope: itemScopeSchema.default('PERSONAL'),
  categoryId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).nullable().optional(),
  period: dayPeriodSchema.default('ANYTIME'),
  scheduledTime: scheduledTimeSchema.nullable().optional(),
  durationMinutes: z.number().int().min(5).max(720).nullable().optional(),
  completionMode: routineCompletionModeSchema.default('PER_USER'),
  recurrenceType: recurrenceTypeSchema.exclude(['NONE']).default('DAILY'),
  recurrenceDaysOfWeek: z.array(z.number().int().min(0).max(6)).default([]),
  recurrenceDayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
  reminderMinutesBefore: z.number().int().min(0).max(1440).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateRoutineSchema = createRoutineSchema
  .partial()
  .omit({ scope: true })
  .extend({
    active: z.boolean().optional(),
  });

export const routineCheckinSchema = z.object({
  localDate: localDateSchema,
  status: checkinStatusSchema.nullable(), // null = desmarcar (remover check-in)
});

// Timeline query
export const timelineQuerySchema = z.object({
  from: localDateSchema,
  to: localDateSchema,
  scope: z.enum(['ALL', 'PERSONAL', 'SHARED']).default('ALL'),
});

export type ItemScope = z.infer<typeof itemScopeSchema>;
export type CalendarItemKind = z.infer<typeof calendarItemKindSchema>;
export type CalendarItemStatus = z.infer<typeof calendarItemStatusSchema>;
export type RecurrenceType = z.infer<typeof recurrenceTypeSchema>;
export type DayPeriod = z.infer<typeof dayPeriodSchema>;
export type RoutineCompletionMode = z.infer<typeof routineCompletionModeSchema>;
export type CheckinStatus = z.infer<typeof checkinStatusSchema>;
export type ItemSource = z.infer<typeof itemSourceSchema>;
