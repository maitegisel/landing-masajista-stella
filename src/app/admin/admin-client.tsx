'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { setBookingStatus } from '@/app/reservar/actions';
import { btn, card, cap, field, ring, StatusBadge } from '@/components/sm-ui';
import { formatDate, formatTime, money, STATES } from '@/lib/booking';

export type Row = {
  id: string;
  serviceName: string;
  serviceMin: number;
  servicePriceCents: number;
  date: string;
  startMin: number;
  name: string;
  phone: string;
  note: string;
  status: string;
};

/** Mantiene el panel al día entre dispositivos: refresca cada 60 s solo con la pestaña visible. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [router]);
  return null;
}

function Entry({ r, showDate }: { r: Row; showDate: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(r.status);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => setValue(r.status), [r.status]);

  async function change(next: string) {
    setValue(next);
    setBusy(true);
    setMsg('');
    try {
      const res = await setBookingStatus(r.id, next);
      if (!res.ok) {
        setValue(r.status);
        setMsg(res.message ?? 'No se pudo cambiar el estado.');
      }
      router.refresh();
    } catch {
      setValue(r.status);
      setMsg('No se pudo cambiar el estado. Revisá tu conexión o volvé a ingresar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={`${card} group`}>
      <summary className={`flex list-none items-start gap-3 rounded-lg [&::-webkit-details-marker]:hidden ${ring}`}>
        <span className="w-14 shrink-0 font-display text-xl text-plum tabular-nums">{formatTime(r.startMin)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="break-words">{r.name}</b>
            <StatusBadge status={r.status} />
          </span>
          <span className="mt-0.5 block text-sm text-stone-600">
            {showDate ? `${cap(formatDate(r.date))} · ` : ''}
            {r.serviceName} · {r.serviceMin} min · {money(r.servicePriceCents)}
          </span>
        </span>
        <span aria-hidden className="mt-1 text-stone-400 transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="mt-3 border-t border-line/70 pt-3 text-[15px]">
        <p>
          {cap(formatDate(r.date))} ·{' '}
          <a className="font-medium text-brand hover:underline" href={`tel:${r.phone}`}>
            {r.phone}
          </a>
        </p>
        <p className="mt-1 break-words text-stone-700">{r.note ? `Nota: ${r.note}` : 'Sin nota.'}</p>
        <label className="mt-3 block text-sm font-medium">
          Estado
          <select className={field} disabled={busy} onChange={(e) => void change(e.target.value)} value={value}>
            {STATES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        {msg ? (
          <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {msg}
          </p>
        ) : null}
      </div>
    </details>
  );
}

export function EntryList({ rows, showDate = false }: { rows: Row[]; showDate?: boolean }) {
  if (!rows.length) return <p className={`${card} text-stone-600`}>No hay citas para mostrar.</p>;
  return (
    <div className="grid gap-3">
      {rows.map((r) => (
        <Entry key={r.id} r={r} showDate={showDate} />
      ))}
    </div>
  );
}

const csvCell = (v: string | number) => {
  let t = String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
};

function exportCsv(rows: Row[]) {
  const head = ['Fecha', 'Hora', 'Nombre', 'Teléfono', 'Servicio', 'Duración (min)', 'Precio (€)', 'Estado', 'Nota'];
  const lines = rows.map((r) =>
    [r.date, formatTime(r.startMin), r.name, r.phone, r.serviceName, r.serviceMin, r.servicePriceCents / 100, r.status, r.note]
      .map(csvCell)
      .join(','),
  );
  const csv = `﻿${[head.map(csvCell).join(','), ...lines].join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'reservas-sm-masajista.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReservasPanel({
  rows, from, to, status, truncated,
}: { rows: Row[]; from: string; to: string; status: string; truncated: boolean }) {
  const router = useRouter();
  const apply = (next: { from?: string; to?: string; status?: string }) => {
    const p = new URLSearchParams({ tab: 'reservas', from, to, status, ...next });
    router.replace(`/admin?${p.toString()}`);
  };
  return (
    <>
      <div className={`${card} mt-3`}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Desde
            <input className={field} defaultValue={from} key={`f${from}`} onChange={(e) => apply({ from: e.target.value })} type="date" />
          </label>
          <label className="block text-sm font-medium">
            Hasta
            <input className={field} defaultValue={to} key={`t${to}`} onChange={(e) => apply({ to: e.target.value })} type="date" />
          </label>
        </div>
        <label className="mt-3 block text-sm font-medium">
          Estado
          <select className={field} onChange={(e) => apply({ status: e.target.value })} value={status}>
            {['Todas', ...STATES].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-stone-600">
            {rows.length} {rows.length === 1 ? 'reserva' : 'reservas'}
            {truncated ? ' (primeras 200: acotá el rango de fechas)' : ''}
          </p>
          <button className={btn} disabled={!rows.length} onClick={() => exportCsv(rows)} type="button">
            Exportar CSV
          </button>
        </div>
      </div>
      <div className="mt-3">
        <EntryList rows={rows} showDate />
      </div>
    </>
  );
}
