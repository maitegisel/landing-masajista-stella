'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { createBooking, getTakenSlots, lookupBooking, type PublicBooking } from '@/app/reservar/actions';
import { btn, btnPrimary, card, cap, field, ring, selectedCls, StatusBadge } from '@/components/sm-ui';
import {
  daySlots, formatDate, formatTime, MAX_DAYS_AHEAD, nowMendoza, parseDate, money, PHONE, PHONE_TEL, shiftDate, weekday, type Svc,
} from '@/lib/booking';

type View = 'home' | 'booking' | 'success' | 'lookup';
type Done = { id: string; code: string; svcName: string; min: number; priceCents: number; date: string; startMin: number; name: string };

const MAPS = 'https://maps.google.com/?q=Figueroa+Alcorta+747+Godoy+Cruz+Mendoza';
const WEEK = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

const monthRange = (mo: string): [string, string] => {
  const [y, m] = mo.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [`${mo}-01`, `${mo}-${String(days).padStart(2, '0')}`];
};
const shiftMonth = (mo: string, n: number) => {
  const [y, m] = mo.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const monthLabel = (mo: string) =>
  cap(parseDate(`${mo}-01`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }));

function downloadIcs(b: Done) {
  const [y, mo, da] = b.date.split('-').map(Number);
  const start = new Date(Date.UTC(y, mo - 1, da, 0, b.startMin + 180)); // Mendoza = UTC-3
  const end = new Date(start.getTime() + b.min * 60_000);
  const f = (x: Date) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SM Masajista//ES', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${b.id}@smmasajista`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:${b.svcName} - SM Masajista`,
    'LOCATION:Figueroa Alcorta 747\\, Godoy Cruz\\, Mendoza',
    `DESCRIPTION:Cita con Stella. Cambios o cancelaciones con 4 horas de anticipación: ${PHONE}.`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Tu cita en SM Masajista', 'TRIGGER:-PT2H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cita-sm-masajista.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Summary({ sv, date, startMin, status }: { sv: { name: string; min: number; priceCents: number }; date: string; startMin: number; status?: string }) {
  return (
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <b className="text-lg">{sv.name}</b>
        {status ? <StatusBadge status={status} /> : null}
      </div>
      <p className="mt-1 leading-relaxed">
        {cap(formatDate(date))} · {formatTime(startMin)} hs
      </p>
      <p className="text-stone-600">
        {sv.min} min · {money(sv.priceCents)}
      </p>
    </div>
  );
}

function Pin() {
  return (
    <svg aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" strokeLinejoin="round" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

export function BookingApp({ services }: { services: Svc[] }) {
  const [view, setView] = useState<View>('home');
  const [step, setStep] = useState(1);
  const [sid, setSid] = useState('');
  const svcSel = services.find((x) => x.id === sid) ?? services[0];
  const s = svcSel?.min ?? 30;
  const [d, setD] = useState('');
  const [m, setM] = useState<number | null>(null);
  const [month, setMonth] = useState(() => nowMendoza().date.slice(0, 7));
  const [taken, setTaken] = useState<Record<string, number[]>>({});
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [loadErr, setLoadErr] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', note: '', accept: false });
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState('');
  const [dupe, setDupe] = useState(false);
  const [last, setLast] = useState<Done | null>(null);
  const [copied, setCopied] = useState(false);
  const [lk, setLk] = useState({ phone: '', code: '' });
  const [lkPending, setLkPending] = useState(false);
  const [lkResult, setLkResult] = useState<PublicBooking | null | undefined>(undefined);
  const [lkErr, setLkErr] = useState('');

  const loadMonth = useCallback(async (mo: string) => {
    const [a, b] = monthRange(mo);
    try {
      const r = await getTakenSlots(a, b);
      setTaken((prev) => {
        const n: Record<string, number[]> = {};
        for (const k of Object.keys(prev)) if (k < a || k > b) n[k] = prev[k];
        return { ...n, ...r };
      });
      setLoaded((p) => ({ ...p, [mo]: true }));
      setLoadErr(false);
    } catch {
      setLoadErr(true);
    }
  }, []);

  // Disponibilidad del mes visible: al entrar, al cambiar de mes y cada 60 s solo con la pestaña visible.
  useEffect(() => {
    if (view !== 'booking' || step < 2) return;
    void loadMonth(month);
    const tick = () => {
      if (document.visibilityState === 'visible') void loadMonth(month);
    };
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [view, step, month, loadMonth]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view, step]);

  const go = (v: View) => {
    setView(v);
    setErr('');
    setDupe(false);
  };
  const startBooking = () => {
    setStep(1);
    setNotice('');
    go('booking');
  };
  const slotsOf = (date: string, svc: number) => daySlots(date, svc, taken[date] ?? []);
  const today = nowMendoza().date;
  const maxDate = shiftDate(today, MAX_DAYS_AHEAD);

  function pickService(id: string) {
    setSid(id);
    setD('');
    setM(null);
  }
  function moveMonth(n: number) {
    setMonth((mo) => shiftMonth(mo, n));
    setD('');
    setM(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending || m === null) return;
    const name = form.name.trim();
    if (!name) return setErr('Escribí tu nombre.');
    if (form.phone.replace(/\D/g, '').length < 9) return setErr('Ingresá al menos 9 dígitos en el teléfono.');
    setPending(true);
    setErr('');
    setDupe(false);
    try {
      const fresh = await getTakenSlots(d, d);
      setTaken((p) => ({ ...p, [d]: fresh[d] ?? [] }));
      if (!daySlots(d, s, fresh[d] ?? []).some((x) => x.t === m && x.ok)) {
        setM(null);
        setStep(3);
        setNotice('Ese horario acaba de ser reservado. Elegí otro.');
        return;
      }
      const r = await createBooking({ serviceId: svcSel.id, date: d, startMin: m, name, phone: form.phone, note: form.note });
      if (r.ok) {
        setLast({ id: r.id, code: r.code, svcName: svcSel.name, min: svcSel.min, priceCents: svcSel.priceCents, date: d, startMin: m, name });
        setCopied(false);
        setView('success');
        return;
      }
      if (r.error === 'taken') {
        setM(null);
        setStep(3);
        setNotice(r.message);
        void loadMonth(d.slice(0, 7));
        return;
      }
      setDupe(r.error === 'duplicate');
      setErr(r.message);
    } catch {
      setErr('No pudimos completar la reserva. Revisá tu conexión e intentá de nuevo.');
    } finally {
      setPending(false);
    }
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    if (lkPending) return;
    setLkErr('');
    setLkResult(undefined);
    const hasPhone = lk.phone.replace(/\D/g, '').length >= 9;
    const hasCode = lk.code.trim().length === 6;
    if (!hasPhone && !hasCode) return setLkErr('Ingresá tu teléfono o tu código de consulta (6 caracteres).');
    setLkPending(true);
    try {
      setLkResult(await lookupBooking(lk.phone, lk.code));
    } catch {
      setLkErr('No pudimos consultar ahora. Intentá de nuevo en un momento.');
    } finally {
      setLkPending(false);
    }
  }

  /* ---------------------------------- Inicio ---------------------------------- */
  if (view === 'home')
    return (
      <div>
        <h1 className="text-center text-[34px] leading-tight sm:text-[40px]">Stella Medina Masajista</h1>
        <p className="mt-1 text-center text-lg text-stone-700">Tu momento de bienestar y desconexión</p>

        <div
          aria-hidden
          className="mt-6 rounded-[20px] bg-[linear-gradient(130deg,var(--color-sand-light),var(--color-sand-dark))] px-6 py-12 text-center text-[68px] leading-none text-white [text-shadow:0_2px_16px_#7c5f4a40] sm:py-16 sm:text-[84px]"
        >
          ❋
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <button className={`${btnPrimary} sm:text-lg`} onClick={startBooking} type="button">
            Reservar cita
          </button>
          <button className={`${btn} w-full sm:w-auto`} onClick={() => go('lookup')} type="button">
            ¿Ya tenés reserva? Consultá tu cita
          </button>
        </div>

        <section className={`${card} mt-6`}>
          <div className="flex gap-3">
            <Pin />
            <div className="min-w-0">
              <a className="font-medium text-stone-900 hover:text-brand" href={MAPS} rel="noreferrer" target="_blank">
                Figueroa Alcorta 747 · Godoy Cruz · Mendoza
              </a>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
                <dt className="font-medium">Mar–Vie</dt>
                <dd>10–14 y 16–20 hs</dd>
                <dt className="font-medium">Sáb</dt>
                <dd>9–14 hs</dd>
                <dt className="font-medium">Dom–Lun</dt>
                <dd className="text-stone-600">Cerrado</dd>
              </dl>
              <p className="mt-3">
                Llamá o escribí a Stella:{' '}
                <a className={`font-medium text-brand hover:underline ${ring} rounded`} href={`tel:${PHONE_TEL}`}>
                  {PHONE}
                </a>
              </p>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-2xl">Servicios</h2>
          <ul className={`${card} mt-3 divide-y divide-line/70 !py-1`}>
            {services.map((x) => (
              <li className="flex items-baseline justify-between gap-4 py-3.5" key={x.name}>
                <div className="min-w-0">
                  <p className="font-medium">{x.name}</p>
                  <p className="text-sm text-stone-600">{x.min} min</p>
                  {x.description ? <p className="text-sm text-stone-500">{x.description}</p> : null}
                </div>
                <p className="shrink-0 font-display text-xl text-plum">{money(x.priceCents)}</p>
              </li>
            ))}
          </ul>
          <button className={`${btnPrimary} mt-4`} disabled={!services.length} onClick={startBooking} type="button">
            Reservar cita
          </button>
        </section>
      </div>
    );

  /* --------------------------------- Consulta --------------------------------- */
  if (view === 'lookup')
    return (
      <div>
        <button className={btn} onClick={() => go('home')} type="button">
          ← Inicio
        </button>
        <h2 className="mt-5 text-3xl">Consultá tu cita</h2>
        <p className="mt-1 text-stone-600">
          Buscá tu cita con el teléfono con el que reservaste o con el código de consulta de 6 caracteres. Alcanza con uno de los dos.
        </p>
        <form className={`${card} mt-4`} onSubmit={search}>
          <label className="block text-sm font-medium">
            Teléfono (opcional si ponés el código)
            <input
              autoComplete="tel"
              className={field}
              inputMode="tel"
              onChange={(e) => setLk({ ...lk, phone: e.target.value })}
              type="tel"
              value={lk.phone}
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Código de consulta (opcional si ponés el teléfono)
            <input
              autoCapitalize="characters"
              autoComplete="off"
              className={`${field} font-mono uppercase tracking-[0.3em]`}
              maxLength={6}
              onChange={(e) => setLk({ ...lk, code: e.target.value.toUpperCase() })}
              spellCheck={false}
              value={lk.code}
            />
          </label>
          {lkErr ? (
            <p className="mt-3 text-sm text-red-600" role="alert">
              {lkErr}
            </p>
          ) : null}
          <button className={`${btnPrimary} mt-4`} disabled={lkPending} type="submit">
            {lkPending ? 'Buscando…' : 'Buscar'}
          </button>
        </form>
        <div aria-live="polite">
          {lkResult ? (
            <div className="mt-4">
              <Summary date={lkResult.date} sv={{ name: lkResult.serviceName, min: lkResult.min, priceCents: lkResult.priceCents }} startMin={lkResult.startMin} status={lkResult.status} />
              <p className="mt-2 text-sm text-stone-600">
                Para cambios o cancelaciones llamá al{' '}
                <a className="font-medium text-brand" href={`tel:${PHONE_TEL}`}>
                  {PHONE}
                </a>{' '}
                con 4 horas de anticipación.
              </p>
            </div>
          ) : lkResult === null ? (
            <p className={`${card} mt-4 text-stone-700`}>
              No encontramos una cita activa con esos datos. Revisá el teléfono y el código, o llamá al{' '}
              <a className="font-medium text-brand" href={`tel:${PHONE_TEL}`}>
                {PHONE}
              </a>
              .
            </p>
          ) : null}
        </div>
      </div>
    );

  /* ----------------------------------- Éxito ---------------------------------- */
  if (view === 'success' && last)
    return (
      <div>
        <div aria-hidden className="mx-auto mt-2 grid size-20 place-items-center rounded-full bg-green-100 text-5xl text-green-600">
          ✓
        </div>
        <h1 className="mt-3 text-center text-[34px] leading-tight sm:text-[40px]">¡Cita reservada!</h1>
        <p className="mt-1 text-center text-stone-600">Gracias, {last.name.split(' ')[0]}.</p>

        <section className="mt-5 rounded-2xl border-2 border-dashed border-brand bg-blush p-5 text-center">
          <h2 className="text-xl">Guardá tu código de consulta</h2>
          <p aria-label={`Código ${last.code.split('').join(' ')}`} className="mt-2 font-mono text-4xl font-semibold tracking-[0.25em] text-stone-900 sm:text-5xl">
            {last.code}
          </p>
          <p className="mt-2 text-sm text-stone-700">
            Con este código y tu teléfono podés consultar tu cita más adelante. No lo compartas: es privado.
          </p>
          <button
            className={`${btn} mt-3 text-sm`}
            onClick={() => {
              void navigator.clipboard?.writeText(last.code).then(() => setCopied(true));
            }}
            type="button"
          >
            {copied ? 'Código copiado' : 'Copiar código'}
          </button>
        </section>

        <div className="mt-4">
          <Summary date={last.date} sv={{ name: last.svcName, min: last.min, priceCents: last.priceCents }} startMin={last.startMin} />
        </div>
        <p className="leading-relaxed">
          Stella te confirmará la cita por WhatsApp. Para cambios o cancelaciones llamá al{' '}
          <a className="font-medium" href={`tel:${PHONE_TEL}`}>
            {PHONE}
          </a>{' '}
          con 4 horas de anticipación.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button className={btn} onClick={() => downloadIcs(last)} type="button">
            Añadir al calendario
          </button>
          <button className={`${btnPrimary} sm:order-first`} onClick={() => go('home')} type="button">
            Volver al inicio
          </button>
        </div>
      </div>
    );

  /* ------------------------------ Reserva (pasos) ----------------------------- */
  if (!svcSel)
    return (
      <div>
        <button className={btn} onClick={() => go('home')} type="button">← Volver</button>
        <p className={`${card} mt-4`}>Por ahora no hay servicios disponibles para reservar. Llamá a Stella: {PHONE}.</p>
      </div>
    );
  const sv = svcSel;
  const bar = (label: string, disabled: boolean) => (
    <div className="sticky bottom-0 z-10 -mx-5 mt-6 border-t border-line/70 bg-paper/95 px-5 pt-3 pb-4 backdrop-blur">
      <p className="text-sm leading-snug text-stone-700">
        <b>{sv.name}</b> · {sv.min} min · {money(sv.priceCents)}
        {d ? ` · ${cap(formatDate(d))}` : ''}
        {m !== null ? ` · ${formatTime(m)} hs` : ''}
      </p>
      <button className={`${btnPrimary} mt-2`} disabled={disabled} onClick={() => setStep(step + 1)} type="button">
        {label}
      </button>
    </div>
  );

  const [y, mm] = month.split('-').map(Number);
  const dim = new Date(Date.UTC(y, mm, 0)).getUTCDate();
  const offset = (weekday(`${month}-01`) + 6) % 7;
  const monthReady = !!loaded[month];

  const daySlotsList = d ? slotsOf(d, s) : [];
  const groups = [
    { label: 'Mañana', list: daySlotsList.filter((x) => x.t < 840) },
    { label: 'Tarde', list: daySlotsList.filter((x) => x.t >= 960) },
  ];

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button className={btn} onClick={() => (step > 1 ? setStep(step - 1) : go('home'))} type="button">
          ← Volver
        </button>
        <span className="text-sm font-medium text-stone-700">Paso {step} de 4</span>
      </div>
      <div
        aria-valuemax={4}
        aria-valuemin={1}
        aria-valuenow={step}
        className="mt-3 h-2 overflow-hidden rounded-full bg-line"
        role="progressbar"
      >
        <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${step * 25}%` }} />
      </div>

      {step === 1 && (
        <>
          <h2 className="mt-5 text-3xl">¿Qué necesitás?</h2>
          <div className="mt-3 grid gap-2">
            {services.map((x) => (
              <button
                aria-pressed={svcSel.id === x.id}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3.5 text-left transition-colors hover:bg-blush ${ring} ${svcSel.id === x.id ? selectedCls : 'border-line'}`}
                key={x.id}
                onClick={() => pickService(x.id)}
                type="button"
              >
                <span className="min-w-0">
                  {x.name}
                  <small className="block text-stone-600">
                    {x.min} min · {money(x.priceCents)}
                  </small>
                </span>
                <span aria-hidden className={`size-5 shrink-0 rounded-full border-2 ${svcSel.id === x.id ? 'border-brand bg-brand shadow-[inset_0_0_0_3px_white]' : 'border-line'}`} />
              </button>
            ))}
          </div>
          {bar('Elegir fecha →', false)}
        </>
      )}

      {step === 2 && (
        <>
          <h2 className="mt-5 text-3xl">¿Qué día te viene bien?</h2>
          <div className={`${card} mt-3`}>
            <div className="flex items-center justify-between gap-2">
              <button aria-label="Mes anterior" className={btn} disabled={month <= today.slice(0, 7)} onClick={() => moveMonth(-1)} type="button">
                ‹
              </button>
              <b className="font-display text-lg text-plum">{monthLabel(month)}</b>
              <button aria-label="Mes siguiente" className={btn} disabled={`${shiftMonth(month, 1)}-01` > maxDate} onClick={() => moveMonth(1)} type="button">
                ›
              </button>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {WEEK.map((x) => (
                <small className="pb-1 text-center text-stone-600" key={x}>
                  {x}
                </small>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span key={`b${i}`} />
              ))}
              {Array.from({ length: dim }, (_, i) => {
                const date = `${month}-${String(i + 1).padStart(2, '0')}`;
                const free = monthReady && date <= maxDate ? slotsOf(date, s).filter((x) => x.ok).length : 0;
                const sel = d === date;
                return (
                  <button
                    aria-pressed={sel}
                    className={`min-h-12 rounded-xl border px-0.5 py-2 text-base leading-tight transition-colors hover:bg-blush disabled:cursor-default disabled:line-through disabled:opacity-40 disabled:hover:bg-white ${ring} ${sel ? selectedCls : 'border-line bg-white'} ${!monthReady ? 'animate-pulse' : ''}`}
                    disabled={free === 0}
                    key={date}
                    onClick={() => {
                      setD(date);
                      setM(null);
                    }}
                    type="button"
                  >
                    {i + 1}
                    {free > 0 && free <= 3 ? <small className="block text-[10px] font-medium text-brand">Últimas</small> : null}
                  </button>
                );
              })}
            </div>
            {loadErr ? (
              <p className="mt-3 text-sm text-red-600" role="alert">
                No pudimos cargar la disponibilidad.{' '}
                <button className="font-medium underline" onClick={() => void loadMonth(month)} type="button">
                  Reintentar
                </button>
              </p>
            ) : !monthReady ? (
              <p className="mt-3 text-sm text-stone-600">Cargando disponibilidad…</p>
            ) : (
              <p className="mt-3 text-xs text-stone-600">Los días tachados no tienen horarios libres.</p>
            )}
          </div>
          {bar('Elegir hora →', !d)}
        </>
      )}

      {step === 3 && (
        <>
          <h2 className="mt-5 text-3xl">¿A qué hora te va mejor?</h2>
          <p className="mt-1 text-stone-600">{d ? cap(formatDate(d)) : ''}</p>
          {notice ? (
            <p className="mt-3 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900" role="alert">
              {notice}
            </p>
          ) : null}
          {groups.map((g) =>
            g.list.length ? (
              <div className={`${card} mt-3`} key={g.label}>
                <h3 className="text-lg">{g.label}</h3>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {g.list.map((x) => (
                    <button
                      aria-pressed={m === x.t}
                      className={`rounded-xl border px-1 py-3 text-base tabular-nums transition-colors hover:bg-blush disabled:cursor-default disabled:line-through disabled:opacity-40 disabled:hover:bg-white ${ring} ${m === x.t ? selectedCls : 'border-line bg-white'}`}
                      disabled={!x.ok}
                      key={x.t}
                      onClick={() => {
                        setM(x.t);
                        setNotice('');
                      }}
                      type="button"
                    >
                      {formatTime(x.t)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null,
          )}
          {!daySlotsList.some((x) => x.ok) ? (
            <p className={`${card} mt-3`}>Ese día ya no tiene horarios libres. Volvé y elegí otra fecha.</p>
          ) : null}
          {bar('Confirmar datos →', m === null)}
        </>
      )}

      {step === 4 && m !== null && (
        <>
          <h2 className="mt-5 text-3xl">Último paso: tus datos de contacto</h2>
          <div className="mt-3">
            <Summary date={d} sv={svcSel} startMin={m} />
          </div>
          <form className={card} onSubmit={submit}>
            <label className="block text-sm font-medium">
              Nombre
              <input
                autoComplete="name"
                className={field}
                maxLength={100}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                value={form.name}
              />
            </label>
            <label className="mt-4 block text-sm font-medium">
              Teléfono
              <input
                autoComplete="tel"
                className={field}
                inputMode="tel"
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                type="tel"
                value={form.phone}
              />
              <small className="mt-1 block font-normal text-stone-600">Te confirmaremos por WhatsApp</small>
            </label>
            <label className="mt-4 block text-sm font-medium">
              Nota opcional
              <textarea
                className={`${field} min-h-24`}
                maxLength={300}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Ej: Llego 5 min tarde..."
                value={form.note}
              />
            </label>
            <label className="mt-4 flex items-start gap-3 text-sm">
              <input
                checked={form.accept}
                className="mt-0.5 size-5 shrink-0 accent-brand"
                onChange={(e) => setForm({ ...form, accept: e.target.checked })}
                required
                type="checkbox"
              />
              <span>Acepto la política de cancelación con 4 horas de anticipación.</span>
            </label>
            {err ? (
              <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                <p>{err}</p>
                {dupe ? (
                  <button
                    className="mt-2 font-medium underline"
                    onClick={() => {
                      setLk({ phone: form.phone, code: '' });
                      setLkResult(undefined);
                      go('lookup');
                    }}
                    type="button"
                  >
                    Consultar mi cita
                  </button>
                ) : null}
              </div>
            ) : null}
            <button className={`${btnPrimary} mt-4`} disabled={pending} type="submit">
              {pending ? 'Reservando…' : 'Confirmar reserva'}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
