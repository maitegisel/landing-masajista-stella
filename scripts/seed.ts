import { db } from '@/db';
import { bookings, bookingSlots } from '@/db/schema';
import { blockMin, cells, nowMendoza, shiftDate, weekday } from '@/lib/booking';

if (process.env.TOTALUM_ENV !== 'dev') throw new Error('seed: dev database only');

const SV = [['Masaje tailandés', 45, 2200], ['Masajes estéticos', 30, 1500], ['Drenaje linfático corporal', 60, 3500], ['Masajes holísticos', 90, 6500], ['Masajes descontracturantes y sedativos', 45, 3000], ['Reflexología podal', 30, 2500]] as const;

let d = nowMendoza().date;
while ([0, 1].includes(weekday(d))) d = shiftDate(d, 1);
let d2 = shiftDate(d, 1);
while ([0, 1].includes(weekday(d2))) d2 = shiftDate(d2, 1);

const rows = [
  ['María García', 0, d, 600, 'Confirmada', ''], ['Carlos Ruiz', 1, d, 660, 'Confirmada', ''],
  ['Laura Fernández', 2, d, 690, 'Pendiente', 'Primera vez, recomendada por Ana'], ['Sofía Martín', 5, d, 960, 'Pendiente', ''],
  ['Elena Sánchez', 3, d, 1020, 'Confirmada', ''], ['Andrea López', 1, d2, 600, 'Confirmada', ''],
  ['Isabel Moreno', 4, d2, 1080, 'Pendiente', ''], ['Carmen Díaz', 5, d2, 1140, 'Confirmada', ''],
] as const;
const ts = new Date();
const stmts = [
  ...rows.map((r, i) => ({
    id: `seed-b${i}`, service: r[1], serviceId: `svc-${r[1]}`, serviceName: SV[r[1]][0], servicePriceCents: SV[r[1]][2], serviceMin: SV[r[1]][1], date: r[2], startMin: r[3], durMin: blockMin(SV[r[1]][1]), name: r[0],
    phone: `26155500${String(i).padStart(2, '0')}`, note: r[5], status: r[4], lookupCode: `DEMO${String(i).padStart(2, '0')}`,
    isDemo: true, createdAt: ts, updatedAt: ts,
  })).map((v) => db.insert(bookings).values(v).onConflictDoNothing()),
  ...rows.map((r, i) => db.insert(bookingSlots).values(cells(r[3], SV[r[1]][1]).map((slotMin) => ({ date: r[2], slotMin, bookingId: `seed-b${i}` }))).onConflictDoNothing()),
];
await db.batch(stmts as unknown as Parameters<typeof db.batch>[0]);
console.log('seeded');
