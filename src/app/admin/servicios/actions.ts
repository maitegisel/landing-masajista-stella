'use server';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

import { db } from '@/db';
import { services } from '@/db/schema';
import { currentSession } from '@/lib/auth';
import { isAdmin } from '@/lib/admin';

export type ServiceRow = {
  id: string; name: string; description: string; priceCents: number; durationMinutes: number; isActive: boolean;
};
export type ServiceInput = { name: string; description: string; price: string; duration: string; isActive: boolean };
export type SaveResult = { ok: true } | { ok: false; errors: Partial<Record<'name' | 'price' | 'duration', string>>; message?: string };

async function requireAdmin() {
  const session = await currentSession();
  if (!session || !isAdmin(session.user)) throw new Error('No autorizado');
}

/** Valida el formulario; devuelve los datos limpios o los errores por campo. */
function parse(input: ServiceInput) {
  const errors: Partial<Record<'name' | 'price' | 'duration', string>> = {};
  const name = String(input?.name ?? '').trim().slice(0, 100);
  const description = String(input?.description ?? '').trim().slice(0, 400);
  if (!name) errors.name = 'Escribí el nombre del servicio.';
  const priceTxt = String(input?.price ?? '').trim().replace(',', '.');
  let priceCents = 0;
  if (!/^\d+(\.\d{1,2})?$/.test(priceTxt) || Number(priceTxt) <= 0 || Number(priceTxt) > 100000) {
    errors.price = 'Ingresá un precio mayor que cero, con hasta dos decimales.';
  } else priceCents = Math.round(Number(priceTxt) * 100);
  const durTxt = String(input?.duration ?? '').trim();
  const durationMinutes = Number(durTxt);
  if (!/^\d+$/.test(durTxt) || durationMinutes <= 0 || durationMinutes > 600) {
    errors.duration = 'Ingresá una duración en minutos mayor que cero.';
  }
  return { errors, name, description, priceCents, durationMinutes, isActive: !!input?.isActive };
}

function refresh() {
  revalidatePath('/');
  revalidatePath('/admin/servicios');
}

export async function createService(input: ServiceInput): Promise<SaveResult> {
  await requireAdmin();
  const v = parse(input);
  if (Object.keys(v.errors).length) return { ok: false, errors: v.errors };
  const ts = new Date();
  const [{ n }] = await db.select({ n: sql<number>`coalesce(max(${services.sortOrder}), -1) + 1` }).from(services);
  await db.insert(services).values({
    id: crypto.randomUUID(), name: v.name, description: v.description, priceCents: v.priceCents,
    durationMinutes: v.durationMinutes, isActive: v.isActive, sortOrder: n, createdAt: ts, updatedAt: ts,
  });
  console.log('service created');
  refresh();
  return { ok: true };
}

export async function updateService(id: string, input: ServiceInput): Promise<SaveResult> {
  await requireAdmin();
  const v = parse(input);
  if (Object.keys(v.errors).length) return { ok: false, errors: v.errors };
  const res = await db.update(services).set({
    name: v.name, description: v.description, priceCents: v.priceCents, durationMinutes: v.durationMinutes,
    isActive: v.isActive, updatedAt: new Date(),
  }).where(and(eq(services.id, String(id)), isNull(services.deletedAt))).returning({ id: services.id });
  if (!res.length) return { ok: false, errors: {}, message: 'El servicio ya no existe.' };
  console.log('service updated', id);
  refresh();
  return { ok: true };
}

export async function setServiceActive(id: string, isActive: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  const res = await db.update(services).set({ isActive: !!isActive, updatedAt: new Date() })
    .where(and(eq(services.id, String(id)), isNull(services.deletedAt))).returning({ id: services.id });
  refresh();
  return { ok: res.length > 0 };
}

/** Eliminación lógica: las reservas guardan su propia copia del servicio. */
export async function deleteService(id: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  const ts = new Date();
  const res = await db.update(services).set({ deletedAt: ts, isActive: false, updatedAt: ts })
    .where(and(eq(services.id, String(id)), isNull(services.deletedAt))).returning({ id: services.id });
  console.log('service deleted', id);
  refresh();
  return { ok: res.length > 0 };
}
