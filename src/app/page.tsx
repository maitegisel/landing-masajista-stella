import type { Metadata } from 'next';

import { getActiveServices } from '@/app/reservar/actions';
import { BookingApp } from '@/components/booking-app';

export const metadata: Metadata = {
  title: 'Masajes en Godoy Cruz, Mendoza',
  description:
    'SM Masajista: masajes tailandeses, drenaje linfático, holísticos y reflexología con Stella en Godoy Cruz, Mendoza. Reservá tu cita online.',
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  const services = await getActiveServices();
  return (
    <main className="mx-auto max-w-[760px] px-5 pt-6 pb-4">
      <BookingApp services={services} />
    </main>
  );
}
