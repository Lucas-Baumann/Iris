-- CreateEnum
CREATE TYPE "HouseholdRole" AS ENUM ('OWNER', 'MEMBER');

-- CreateEnum
CREATE TYPE "ItemScope" AS ENUM ('PERSONAL', 'SHARED');

-- CreateEnum
CREATE TYPE "CalendarItemKind" AS ENUM ('TIME_BLOCK', 'EVENT', 'REMINDER');

-- CreateEnum
CREATE TYPE "CalendarItemStatus" AS ENUM ('PENDING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RecurrenceType" AS ENUM ('NONE', 'DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "DayPeriod" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME');

-- CreateEnum
CREATE TYPE "RoutineCompletionMode" AS ENUM ('PER_USER', 'SHARED_ONCE');

-- CreateEnum
CREATE TYPE "CheckinStatus" AS ENUM ('DONE', 'SKIPPED');

-- CreateEnum
CREATE TYPE "ItemSource" AS ENUM ('IRIS', 'HESTIA', 'APOLO', 'GOOGLE_CALENDAR', 'APPLE_CALENDAR', 'ICS_IMPORT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "olimpo_user_id" UUID,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "households" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "invite_code" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "households_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "household_members" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "HouseholdRole" NOT NULL DEFAULT 'MEMBER',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "household_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "scope" "ItemScope" NOT NULL DEFAULT 'PERSONAL',
    "user_id" UUID NOT NULL,
    "household_id" UUID,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#0EA5E9',
    "icon" TEXT NOT NULL DEFAULT 'calendar',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_items" (
    "id" UUID NOT NULL,
    "scope" "ItemScope" NOT NULL DEFAULT 'PERSONAL',
    "user_id" UUID NOT NULL,
    "household_id" UUID,
    "category_id" UUID,
    "kind" "CalendarItemKind" NOT NULL DEFAULT 'TIME_BLOCK',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "status" "CalendarItemStatus" NOT NULL DEFAULT 'PENDING',
    "all_day" BOOLEAN NOT NULL DEFAULT false,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "local_date" TEXT,
    "recurrence_type" "RecurrenceType" NOT NULL DEFAULT 'NONE',
    "recurrence_interval" INTEGER NOT NULL DEFAULT 1,
    "recurrence_days_of_week" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "recurrence_day_of_month" INTEGER,
    "recurrence_until" TIMESTAMP(3),
    "reminder_minutes_before" INTEGER,
    "source" "ItemSource" NOT NULL DEFAULT 'IRIS',
    "external_id" TEXT,
    "external_metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_item_overrides" (
    "id" UUID NOT NULL,
    "calendar_item_id" UUID NOT NULL,
    "occurrence_date" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "start_at" TIMESTAMP(3),
    "end_at" TIMESTAMP(3),
    "status" "CalendarItemStatus",
    "is_cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "calendar_item_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "routines" (
    "id" UUID NOT NULL,
    "scope" "ItemScope" NOT NULL DEFAULT 'PERSONAL',
    "user_id" UUID NOT NULL,
    "household_id" UUID,
    "category_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "period" "DayPeriod" NOT NULL DEFAULT 'ANYTIME',
    "scheduled_time" TEXT,
    "duration_minutes" INTEGER,
    "completion_mode" "RoutineCompletionMode" NOT NULL DEFAULT 'PER_USER',
    "recurrence_type" "RecurrenceType" NOT NULL DEFAULT 'DAILY',
    "recurrence_days_of_week" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "recurrence_day_of_month" INTEGER,
    "reminder_minutes_before" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "routines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "routine_checkins" (
    "id" UUID NOT NULL,
    "routine_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "local_date" TEXT NOT NULL,
    "status" "CheckinStatus" NOT NULL DEFAULT 'DONE',
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "routine_checkins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_olimpo_user_id_key" ON "users"("olimpo_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "households_invite_code_key" ON "households"("invite_code");

-- CreateIndex
CREATE INDEX "household_members_user_id_idx" ON "household_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "household_members_household_id_user_id_key" ON "household_members"("household_id", "user_id");

-- CreateIndex
CREATE INDEX "categories_user_id_scope_idx" ON "categories"("user_id", "scope");

-- CreateIndex
CREATE INDEX "categories_household_id_idx" ON "categories"("household_id");

-- CreateIndex
CREATE INDEX "calendar_items_user_id_start_at_end_at_idx" ON "calendar_items"("user_id", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "calendar_items_household_id_start_at_end_at_idx" ON "calendar_items"("household_id", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "calendar_items_source_external_id_idx" ON "calendar_items"("source", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_item_overrides_calendar_item_id_occurrence_date_key" ON "calendar_item_overrides"("calendar_item_id", "occurrence_date");

-- CreateIndex
CREATE INDEX "routines_user_id_active_idx" ON "routines"("user_id", "active");

-- CreateIndex
CREATE INDEX "routines_household_id_active_idx" ON "routines"("household_id", "active");

-- CreateIndex
CREATE INDEX "routine_checkins_routine_id_local_date_idx" ON "routine_checkins"("routine_id", "local_date");

-- CreateIndex
CREATE UNIQUE INDEX "routine_checkins_routine_id_user_id_local_date_key" ON "routine_checkins"("routine_id", "user_id", "local_date");

-- AddForeignKey
ALTER TABLE "household_members" ADD CONSTRAINT "household_members_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "household_members" ADD CONSTRAINT "household_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_items" ADD CONSTRAINT "calendar_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_items" ADD CONSTRAINT "calendar_items_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_items" ADD CONSTRAINT "calendar_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_item_overrides" ADD CONSTRAINT "calendar_item_overrides_calendar_item_id_fkey" FOREIGN KEY ("calendar_item_id") REFERENCES "calendar_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routines" ADD CONSTRAINT "routines_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routines" ADD CONSTRAINT "routines_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routines" ADD CONSTRAINT "routines_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routine_checkins" ADD CONSTRAINT "routine_checkins_routine_id_fkey" FOREIGN KEY ("routine_id") REFERENCES "routines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routine_checkins" ADD CONSTRAINT "routine_checkins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
