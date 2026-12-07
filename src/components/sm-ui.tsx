import type { ReactNode } from 'react';

// Piezas visuales compartidas de SM Masajista (la identidad del prototipo de Stella).

export const card = 'rounded-2xl bg-white p-4 shadow-[0_4px_18px_#63334a0b] sm:p-5';
export const btn =
  'rounded-xl border border-line bg-white px-4 py-3 text-base transition-colors hover:bg-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white';
export const btnPrimary =
  'w-full rounded-xl bg-brand px-4 py-3 text-base font-medium text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-40 disabled:hover:brightness-100';
export const field =
  'mt-1.5 block w-full rounded-xl border border-line bg-white px-3 py-3 text-base outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20';
export const selectedCls = 'border-2 border-brand bg-blush';
export const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40';

const badgeTone: Record<string, string> = {
  Pendiente: 'bg-amber-100 text-amber-900',
  Confirmada: 'bg-green-100 text-green-900',
  Cancelada: 'bg-red-100 text-red-900',
  'No show': 'bg-red-100 text-red-900',
  Completada: 'bg-stone-200 text-stone-700',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${badgeTone[status] ?? badgeTone.Completada}`}>
      {status}
    </span>
  );
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Mark({ children }: { children: ReactNode }) {
  return <span className="text-stone-500">{children}</span>;
}
