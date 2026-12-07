import { and, asc, between, eq, gte, lte } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AutoRefresh, EntryList, ReservasPanel, type Row } from './admin-client';
import { db } from '@/db';
import { bookings } from '@/db/schema';
import { btn, btnPrimary, card, cap, ring } from '@/components/sm-ui';
import { isAdmin } from '@/lib/admin';
import { formatDate, nowMendoza, parseDate, SERVICES, shiftDate, STATES, weekday } from '@/lib/booking';
import { loadPage } from '@/lib/load-page';

export const metadata: Metadata = { title: 'Panel de Stella', robots: { index: false, follow: false } };

const cols = {
  id: bookings.id,
  service: bookings.service,
  date: bookings.date,
  startMin: bookings.startMin,
  name: bookings.name,
  phone: bookings.phone,
  note: bookings.note,
  status: bookings.status,
};
const isDate = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const counted = (st: string) => st !== 'Cancelada' && st !== 'No show';
const euros = (rows: { service: number }[]) => rows.reduce((a, r) => a + SERVICES[r.service].price, 0);

function Denied() {
  return (
    <main className="mx-auto max-w-[760px] px-5 py-10">
      <section className={`${card} text-center`}>
        <h1 className="text-3xl">No tenés acceso a este panel</h1>
        <p className="mt-2 text-stone-700">
          El panel es solo para Stella. Si sos ella, ingresá con el correo de administración y confirmá ese correo desde
          tu cuenta.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link className={`${btn} inline-block`} href="/">
            Ir al inicio
          </Link>
          <Link className={`${btnPrimary} inline-block !w-auto px-6`} href="/account">
            Mi cuenta
          </Link>
        </div>
      </section>
    </main>
  );
}

const tabs = [
  ['agenda', 'Agenda'],
  ['reservas', 'Reservas'],
  ['semana', 'Semana'],
] as const;

function Shell({ tab, children }: { tab: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-[760px] px-5 py-6">
      <AutoRefresh />
      <h1 className="text-3xl">Hola, Stella 👋</h1>
      <nav aria-label="Secciones del panel" className="mt-4 grid grid-cols-3 gap-2">
        {tabs.map(([k, label]) => (
          <Link
            aria-current={tab === k ? 'page' : undefined}
            className={`rounded-xl border px-3 py-3 text-center font-medium transition-colors ${ring} ${tab === k ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-blush'}`}
            href={`/admin?tab=${k}`}
            key={k}
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </main>
  );
}

const navBtn = `${btn} min-w-12 text-center`;

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const today = nowMendoza().date;
  const tab = (['agenda', 'reservas', 'semana'] as const).find((t) => t === one(sp.tab)) ?? 'agenda';
  const dayParam = one(sp.day);
  const day = isDate(dayParam) ? dayParam : today;

  if (tab === 'agenda') {
    const { user, data } = await loadPage(
      () => [db_day(day)] as const,
      { signedIn: true },
    );
    if (!user) redirect('/login');
    if (!isAdmin(user)) return <Denied />;
    const rows: Row[] = data[0];
    const valid = rows.filter((r) => counted(r.status));
    return (
      <Shell tab={tab}>
        <div className={`${card} mt-3 flex items-center justify-between gap-2`}>
          <Link aria-label="Día anterior" className={navBtn} href={`/admin?tab=agenda&day=${shiftDate(day, -1)}`}>
            ←
          </Link>
          <b className="min-w-0 flex-1 text-center leading-tight">{cap(formatDate(day))}</b>
          <Link className={navBtn} href="/admin?tab=agenda">
            Hoy
          </Link>
          <Link aria-label="Día siguiente" className={navBtn} href={`/admin?tab=agenda&day=${shiftDate(day, 1)}`}>
            →
          </Link>
        </div>
        <div className={`${card} mt-3`}>
          <span className="font-display text-2xl text-plum">{valid.length}</span> {valid.length === 1 ? 'cita' : 'citas'} ·{' '}
          <span className="font-display text-2xl text-plum">€{euros(valid)}</span> estimados
        </div>
        <div className="mt-3">
          {rows.length ? <EntryList rows={rows} /> : <p className={`${card} text-stone-600`}>No hay citas este día.</p>}
        </div>
      </Shell>
    );
  }

  if (tab === 'reservas') {
    const fromP = one(sp.from);
    const toP = one(sp.to);
    const from = fromP === undefined ? today : isDate(fromP) ? fromP : '';
    const to = isDate(toP) ? toP : '';
    const stP = one(sp.status);
    const status = (STATES as readonly string[]).includes(stP ?? '') ? (stP as string) : 'Todas';
    const { user, data } = await loadPage(
      () =>
        [
          db_list(from, to, status),
        ] as const,
      { signedIn: true },
    );
    if (!user) redirect('/login');
    if (!isAdmin(user)) return <Denied />;
    const all: Row[] = data[0];
    return (
      <Shell tab={tab}>
        <ReservasPanel from={from} rows={all.slice(0, 200)} status={status} to={to} truncated={all.length > 200} />
      </Shell>
    );
  }

  // Semana: martes a sábado (los días de atención) de la semana que contiene `day`.
  const tue = shiftDate(day, -((weekday(day) + 6) % 7) + 1);
  const sat = shiftDate(tue, 4);
  const days = [0, 1, 2, 3, 4].map((i) => shiftDate(tue, i));
  const { user, data } = await loadPage(
    () =>
      [
        db_week(tue, sat),
      ] as const,
    { signedIn: true },
  );
  if (!user) redirect('/login');
  if (!isAdmin(user)) return <Denied />;
  const week = data[0];
  const ok = week.filter((r) => counted(r.status));
  const counts = SERVICES.map((_, i) => ok.filter((r) => r.service === i).length);
  const top = ok.length ? SERVICES[counts.indexOf(Math.max(...counts))].name : 'Sin datos';
  const noShow = week.length ? Math.round((100 * week.filter((r) => r.status === 'No show').length) / week.length) : 0;
  const dn = (x: string) => parseDate(x).getUTCDate();
  const mo = (x: string) => parseDate(x).toLocaleDateString('es-AR', { month: 'long', timeZone: 'UTC' });
  const label = mo(tue) === mo(sat) ? `${dn(tue)} al ${dn(sat)} de ${mo(sat)}` : `${dn(tue)} de ${mo(tue)} al ${dn(sat)} de ${mo(sat)}`;
  return (
    <Shell tab={tab}>
      <div className={`${card} mt-3 flex items-center justify-between gap-2`}>
        <Link aria-label="Semana anterior" className={navBtn} href={`/admin?tab=semana&day=${shiftDate(tue, -7)}`}>
          ←
        </Link>
        <b className="min-w-0 flex-1 text-center leading-tight">Semana del {label}</b>
        <Link className={navBtn} href="/admin?tab=semana">
          Hoy
        </Link>
        <Link aria-label="Semana siguiente" className={navBtn} href={`/admin?tab=semana&day=${shiftDate(tue, 7)}`}>
          →
        </Link>
      </div>
      <div className={`${card} mt-3`}>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="font-display text-3xl text-plum">{ok.length}</p>
            <p className="text-sm text-stone-600">{ok.length === 1 ? 'cita' : 'citas'}</p>
          </div>
          <div>
            <p className="font-display text-3xl text-plum">€{euros(ok)}</p>
            <p className="text-sm text-stone-600">estimados</p>
          </div>
        </div>
        <p className="mt-4">
          Servicio más pedido: <b>{top}</b>
        </p>
        <p className="mt-1">
          No show: <b>{noShow}%</b>
        </p>
      </div>
      <div className="mt-3 grid gap-3">
        {days.map((x) => {
          const n = ok.filter((r) => r.date === x).length;
          return (
            <Link
              className={`${card} block transition-colors hover:bg-blush ${ring}`}
              href={`/admin?tab=agenda&day=${x}`}
              key={x}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span>{cap(formatDate(x))}</span>
                <b className="font-display text-xl text-plum">{n}</b>
              </div>
              <div className="mt-2 h-4 rounded-full bg-line/50">
                <div className="h-4 rounded-full bg-brand" style={{ width: `${Math.min(100, n * 10)}%` }} />
              </div>
            </Link>
          );
        })}
      </div>
    </Shell>
  );
}

function db_day(day: string) {
  return db.select(cols).from(bookings).where(eq(bookings.date, day)).orderBy(asc(bookings.startMin)).limit(100);
}
function db_list(from: string, to: string, status: string) {
  const conds = [from ? gte(bookings.date, from) : undefined, to ? lte(bookings.date, to) : undefined, status !== 'Todas' ? eq(bookings.status, status) : undefined];
  return db
    .select(cols)
    .from(bookings)
    .where(and(...conds))
    .orderBy(asc(bookings.date), asc(bookings.startMin))
    .limit(201);
}
function db_week(a: string, b: string) {
  return db
    .select({ service: bookings.service, date: bookings.date, status: bookings.status })
    .from(bookings)
    .where(between(bookings.date, a, b))
    .limit(1000);
}
