'use server';

import { and, between, eq, inArray, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { bookings, bookingSlots } from '@/db/schema';
import { currentSession } from '@/lib/auth';
import { isAdmin } from '@/lib/admin';
import {
  cells, daySlots, digits, isActive, MAX_DAYS_AHEAD, nowMendoza, SERVICES, shiftDate, STATES, blockMin,
} from '@/lib/booking';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join('');
}
const isDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

export type PublicBooking = { service: number; date: string; startMin: number; status: string };

/** Tramos ocupados entre dos fechas (público: solo horas, sin datos personales). */
export async function getTakenSlots(from: string, to: string): Promise<Record<string, number[]>> {
  if (!isDate(from) || !isDate(to) || to < from || to > shiftDate(from, 400)) return {};
  const rows = await db
    .select({ date: bookingSlots.date, slot: bookingSlots.slotMin })
    .from(bookingSlots)
    .where(between(bookingSlots.date, from, to))
    .limit(5000);
  const out: Record<string, number[]> = {};
  for (const r of rows) (out[r.date] ??= []).push(r.slot);
  return out;
}

export type CreateResult =
  | { ok: true; id: string; code: string }
  | { ok: false; error: 'invalid' | 'taken' | 'duplicate'; message: string };

export async function createBooking(input: {
  service: number; date: string; startMin: number; name: string; phone: string; note?: string;
}): Promise<CreateResult> {
  const name = String(input.name ?? '').trim().slice(0, 100);
  const phone = digits(input.phone ?? '');
  const note = String(input.note ?? '').trim().slice(0, 300);
  const { service, date, startMin } = input;
  if (!name || phone.length < 9 || phone.length > 15 || !Number.isInteger(service) || !SERVICES[service] || !isDate(date) || !Number.isInteger(startMin))
    return { ok: false, error: 'invalid', message: 'Revisá los datos: nombre y al menos 9 dígitos de teléfono.' };
  const now = nowMendoza();
  if (date > shiftDate(now.date, MAX_DAYS_AHEAD)) return { ok: false, error: 'invalid', message: 'Fecha demasiado lejana.' };
  const free = daySlots(date, service, []).some((s) => s.t === startMin && s.ok);
  if (!free) return { ok: false, error: 'taken', message: 'Ese horario ya no está disponible.' };

  const id = crypto.randomUUID();
  const code = newCode();
  const ts = new Date();
  try {
    // Atómico: si un tramo ya está ocupado (clave primaria) o el teléfono ya tiene cita activa (índice único), no se guarda nada.
    await db.batch([
      db.insert(bookings).values({ id, service, date, startMin, durMin: blockMin(service), name, phone, note, status: 'Pendiente', lookupCode: code, createdAt: ts, updatedAt: ts }),
      db.insert(bookingSlots).values(cells(startMin, service).map((slotMin) => ({ date, slotMin, bookingId: id }))),
    ]);
  } catch (err) {
    const dup = await db.select({ id: bookings.id }).from(bookings)
      .where(and(eq(bookings.phone, phone), inArray(bookings.status, ['Pendiente', 'Confirmada']))).limit(1);
    console.error('createBooking conflict', err instanceof Error ? err.message : err);
    if (dup.length) return { ok: false, error: 'duplicate', message: 'Ya tenés una cita reservada. ¿Querés consultarla?' };
    return { ok: false, error: 'taken', message: 'Ese horario acaba de ser reservado. Elegí otro.' };
  }
  console.log('booking created', id);
  revalidatePath('/admin');
  return { ok: true, id, code };
}

/** Consulta pública: teléfono o código privado (basta uno de los dos). */
export async function lookupBooking(phoneRaw: string, codeRaw: string): Promise<PublicBooking | null> {
  const phone = digits(phoneRaw ?? '');
  const code = String(codeRaw ?? '').trim().toUpperCase();
  const byPhone = phone.length >= 9 ? eq(bookings.phone, phone) : undefined;
  const byCode = code.length === 6 ? eq(bookings.lookupCode, code) : undefined;
  const match = byPhone && byCode ? or(byPhone, byCode) : byPhone ?? byCode;
  if (!match) return null;
  const [r] = await db.select().from(bookings)
    .where(and(match, inArray(bookings.status, ['Pendiente', 'Confirmada']))).orderBy(bookings.date, bookings.startMin).limit(1);
  return r ? { service: r.service, date: r.date, startMin: r.startMin, status: r.status } : null;
}

async function requireAdmin() {
  const session = await currentSession();
  if (!session || !isAdmin(session.user)) throw new Error('No autorizado');
}

export async function setBookingStatus(id: string, status: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!(STATES as readonly string[]).includes(status)) return { ok: false, message: 'Estado no válido' };
  const [r] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!r) return { ok: false, message: 'No existe la reserva' };
  const upd = db.update(bookings).set({ status, updatedAt: new Date() }).where(eq(bookings.id, id));
  try {
    if (isActive(status) && !isActive(r.status)) {
      await db.batch([upd, db.insert(bookingSlots).values(cells(r.startMin, r.service).map((slotMin) => ({ date: r.date, slotMin, bookingId: id })))]);
    } else if (!isActive(status) && isActive(r.status)) {
      await db.batch([upd, db.delete(bookingSlots).where(eq(bookingSlots.bookingId, id))]);
    } else {
      await upd;
    }
  } catch (err) {
    console.error('setBookingStatus conflict', err instanceof Error ? err.message : err);
    return { ok: false, message: 'Reserva incompatible: el horario o el teléfono ya tienen otra cita activa.' };
  }
  revalidatePath('/admin');
  return { ok: true };
}

