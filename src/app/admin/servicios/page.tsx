import { and, asc, isNull } from 'drizzle-orm';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Denied, AdminShell } from '../shell';
import { ServiciosPanel } from './servicios-client';
import { db } from '@/db';
import { services } from '@/db/schema';
import { isAdmin } from '@/lib/admin';
import { loadPage } from '@/lib/load-page';

export const metadata: Metadata = { title: 'Mis servicios', robots: { index: false, follow: false } };

export default async function ServiciosPage() {
  const { user, data } = await loadPage(
    () =>
      [
        db
          .select({
            id: services.id, name: services.name, description: services.description, priceCents: services.priceCents,
            durationMinutes: services.durationMinutes, isActive: services.isActive,
          })
          .from(services)
          .where(and(isNull(services.deletedAt)))
          .orderBy(asc(services.sortOrder), asc(services.createdAt))
          .limit(200),
      ] as const,
    { signedIn: true },
  );
  if (!user) redirect('/login');
  if (!isAdmin(user)) return <Denied />;
  return (
    <AdminShell tab="servicios">
      <ServiciosPanel items={data[0]} />
    </AdminShell>
  );
}
