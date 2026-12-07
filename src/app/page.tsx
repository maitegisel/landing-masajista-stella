import type { Metadata } from 'next';

import { BookingApp } from '@/components/booking-app';

export const metadata: Metadata = {
  title: 'Masajes en Godoy Cruz, Mendoza',
  description:
    'SM Masajista: masajes tailandeses, drenaje linfático, holísticos y reflexología con Stella en Godoy Cruz, Mendoza. Reservá tu cita online.',
};

export default function Home() {
  return (
    <main className="mx-auto max-w-[760px] px-5 pt-6 pb-4">
      <BookingApp />
    </main>
  );
}
