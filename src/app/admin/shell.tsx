import Link from 'next/link';

import { AutoRefresh } from './admin-client';
import { btn, btnPrimary, card, ring } from '@/components/sm-ui';

const icon = (d: string) => (
  <svg aria-hidden className="size-5 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
    <path d={d} />
  </svg>
);

const tabs = [
  ['agenda', 'Agenda', '/admin?tab=agenda', 'M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'],
  ['reservas', 'Reservas', '/admin?tab=reservas', 'M9 5h10M9 12h10M9 19h10M4 5h.01M4 12h.01M4 19h.01'],
  ['servicios', 'Servicios', '/admin/servicios', 'M12 21c-4-3-8-6-8-10a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 11c0 4-4 7-8 10Z'],
  ['metricas', 'Métricas', '/admin?tab=metricas', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
] as const;

export function AdminShell({ tab, children }: { tab: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-[760px] px-5 py-6">
      <AutoRefresh />
      <h1 className="text-3xl">Hola, Stella 👋</h1>
      <nav aria-label="Secciones del panel" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tabs.map(([k, label, href, path]) => (
          <Link
            aria-current={tab === k ? 'page' : undefined}
            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-center font-medium transition-colors ${ring} ${tab === k ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-blush'}`}
            href={href}
            key={k}
          >
            {icon(path)}
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </main>
  );
}

export function Denied() {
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
