// The project's Drizzle schema — the source of truth for `npm run db:generate` (A3.5). Add the app's tables
// below. Event logs, telemetry and analytics streams do not belong in this database (A3.18).
export * from './schema.auth';

import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

// Citas. `phone` = solo dígitos. Un teléfono solo puede tener una cita activa (índice único parcial).
export const bookings = sqliteTable(
  'bookings',
  {
    id: text().primaryKey(),
    service: integer().notNull(),
    date: text().notNull(),
    startMin: integer('start_min').notNull(),
    durMin: integer('dur_min').notNull(),
    name: text().notNull(),
    phone: text().notNull(),
    note: text().notNull().default(''),
    status: text().notNull().default('Pendiente'),
    lookupCode: text('lookup_code').notNull(),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('bookings_date_start_idx').on(t.date, t.startMin),
    index('bookings_status_date_idx').on(t.status, t.date),
    uniqueIndex('bookings_active_phone_uq')
      .on(t.phone)
      .where(sql`${t.status} in ('Pendiente','Confirmada')`),
  ],
);

// Un registro por cada tramo de 30 min ocupado por una cita activa: la clave primaria impide solapamientos.
export const bookingSlots = sqliteTable(
  'booking_slots',
  {
    date: text().notNull(),
    slotMin: integer('slot_min').notNull(),
    bookingId: text('booking_id')
      .notNull()
      .references(() => bookings.id),
  },
  (t) => [primaryKey({ columns: [t.date, t.slotMin] }), index('booking_slots_booking_idx').on(t.bookingId)],
);
