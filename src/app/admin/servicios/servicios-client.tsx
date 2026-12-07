'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';

import { createService, deleteService, setServiceActive, updateService, type ServiceRow } from './actions';
import { btn, btnPrimary, card, field, ring } from '@/components/sm-ui';
import { money } from '@/lib/booking';

type Form = { name: string; description: string; price: string; duration: string; isActive: boolean };
const empty: Form = { name: '', description: '', price: '', duration: '', isActive: true };
const priceText = (c: number) => (c / 100).toFixed(2).replace(/\.00$/, '');

const Svg = ({ d }: { d: string }) => (
  <svg aria-hidden className="size-4 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
    <path d={d} />
  </svg>
);
const PENCIL = 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z';
const TRASH = 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6';

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      aria-checked={on}
      aria-label={label}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${ring} ${on ? 'bg-[#16A34A]' : 'bg-stone-300'}`}
      onClick={onChange}
      role="switch"
      type="button"
    >
      <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={onClose}>
      <div aria-label={title} aria-modal className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog">
        <h2 className="text-2xl">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ServiciosPanel({ items }: { items: ServiceRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'price' | 'duration', string>>>({});
  const [formMsg, setFormMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<ServiceRow | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const term = q.trim().toLowerCase();
  const list = items.filter(
    (x) => (!term || x.name.toLowerCase().includes(term)) && (status === 'todos' || (status === 'activos') === x.isActive),
  );

  const openNew = () => {
    setErrors({});
    setFormMsg('');
    setEditing({ id: null, form: empty });
  };
  const openEdit = (x: ServiceRow) => {
    setErrors({});
    setFormMsg('');
    setEditing({ id: x.id, form: { name: x.name, description: x.description, price: priceText(x.priceCents), duration: String(x.durationMinutes), isActive: x.isActive } });
  };
  const setF = (patch: Partial<Form>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e));

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing || busy) return;
    setBusy(true);
    setFormMsg('');
    try {
      const res = editing.id ? await updateService(editing.id, editing.form) : await createService(editing.form);
      if (res.ok) {
        setToast({ text: editing.id ? 'Servicio actualizado correctamente' : 'Servicio añadido correctamente', ok: true });
        setEditing(null);
        router.refresh();
      } else {
        setErrors(res.errors);
        setFormMsg(res.message ?? '');
      }
    } catch {
      setFormMsg('No se pudo guardar. Revisá tu conexión o volvé a ingresar.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(x: ServiceRow) {
    try {
      const r = await setServiceActive(x.id, !x.isActive);
      setToast(r.ok ? { text: x.isActive ? 'Servicio desactivado' : 'Servicio activado', ok: true } : { text: 'No se pudo cambiar el estado', ok: false });
    } catch {
      setToast({ text: 'No se pudo cambiar el estado', ok: false });
    }
    router.refresh();
  }

  async function confirmDelete() {
    if (!del || busy) return;
    setBusy(true);
    try {
      const r = await deleteService(del.id);
      setToast(r.ok ? { text: 'Servicio eliminado', ok: true } : { text: 'No se pudo eliminar', ok: false });
    } catch {
      setToast({ text: 'No se pudo eliminar', ok: false });
    } finally {
      setBusy(false);
      setDel(null);
      router.refresh();
    }
  }

  const badge = (on: boolean) => (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${on ? 'bg-green-100 text-green-900' : 'bg-stone-200 text-stone-700'}`}>
      {on ? 'Activo' : 'Inactivo'}
    </span>
  );
  const actions = (x: ServiceRow) => (
    <div className="flex items-center gap-2">
      <button aria-label={`Editar ${x.name}`} className={`${btn} flex items-center gap-1.5 !px-3 !py-2 text-sm`} onClick={() => openEdit(x)} type="button">
        <Svg d={PENCIL} /> Editar
      </button>
      <button aria-label={`Eliminar ${x.name}`} className={`${btn} flex items-center gap-1.5 !px-3 !py-2 text-sm text-[#DC2626]`} onClick={() => setDel(x)} type="button">
        <Svg d={TRASH} /> Eliminar
      </button>
    </div>
  );

  return (
    <>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-3xl">Mis servicios</h2>
          <p className="mt-1 text-stone-600">Gestioná tus tratamientos, precios y duración desde un único lugar</p>
        </div>
        <button className={`${btnPrimary} !w-full sm:!w-auto`} onClick={openNew} type="button">
          + Añadir servicio
        </button>
      </div>

      <div className={`${card} mt-4 grid gap-3 sm:grid-cols-[1fr_auto]`}>
        <input aria-label="Buscar por nombre" className={`${field} !mt-0`} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" type="search" value={q} />
        <div className="flex gap-1" role="group" aria-label="Filtrar por estado">
          {(['todos', 'activos', 'inactivos'] as const).map((k) => (
            <button
              aria-pressed={status === k}
              className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium capitalize ${ring} ${status === k ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:bg-blush'}`}
              key={k}
              onClick={() => setStatus(k)}
              type="button"
            >
              {k === 'todos' ? 'Todos' : k === 'activos' ? 'Activos' : 'Inactivos'}
            </button>
          ))}
        </div>
      </div>

      {!list.length ? (
        <p className={`${card} mt-3 text-stone-600`}>{items.length ? 'No hay servicios que coincidan con la búsqueda.' : 'Todavía no cargaste servicios. Añadí el primero.'}</p>
      ) : (
        <>
          <div className={`${card} mt-3 hidden overflow-x-auto !p-0 md:block`}>
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-line/70 text-sm text-stone-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Servicio</th>
                  <th className="px-3 py-3 font-medium">Duración</th>
                  <th className="px-3 py-3 font-medium">Precio</th>
                  <th className="px-3 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {list.map((x) => (
                  <tr className="align-top" key={x.id}>
                    <td className="px-4 py-3">
                      <b>{x.name}</b>
                      {x.description ? <p className="max-w-xs text-sm text-stone-600">{x.description}</p> : null}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{x.durationMinutes} min</td>
                    <td className="px-3 py-3 whitespace-nowrap font-display text-lg text-plum">{money(x.priceCents)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <Switch label={`${x.isActive ? 'Desactivar' : 'Activar'} ${x.name}`} on={x.isActive} onChange={() => void toggle(x)} />
                        {badge(x.isActive)}
                      </div>
                    </td>
                    <td className="px-4 py-3">{actions(x)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid gap-3 md:hidden">
            {list.map((x) => (
              <div className={card} key={x.id}>
                <div className="flex items-start justify-between gap-3">
                  <b className="min-w-0 break-words text-lg">{x.name}</b>
                  <span className="font-display text-xl text-plum">{money(x.priceCents)}</span>
                </div>
                {x.description ? <p className="mt-1 text-sm text-stone-600">{x.description}</p> : null}
                <p className="mt-1 text-sm text-stone-700">{x.durationMinutes} min</p>
                <div className="mt-3 flex items-center gap-2">
                  <Switch label={`${x.isActive ? 'Desactivar' : 'Activar'} ${x.name}`} on={x.isActive} onChange={() => void toggle(x)} />
                  {badge(x.isActive)}
                </div>
                <div className="mt-3">{actions(x)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {editing ? (
        <Modal onClose={() => setEditing(null)} title={editing.id ? 'Editar servicio' : 'Añadir servicio'}>
          <form className="mt-3 grid gap-3" noValidate onSubmit={save}>
            <label className="block text-sm font-medium">
              Nombre del servicio *
              <input className={field} maxLength={100} onChange={(e) => setF({ name: e.target.value })} value={editing.form.name} />
              {errors.name ? <span className="mt-1 block text-sm text-[#DC2626]">{errors.name}</span> : null}
            </label>
            <label className="block text-sm font-medium">
              Descripción
              <textarea className={field} maxLength={400} onChange={(e) => setF({ description: e.target.value })} rows={3} value={editing.form.description} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">
                Precio (€) *
                <input className={field} inputMode="decimal" onChange={(e) => setF({ price: e.target.value })} placeholder="22,50" value={editing.form.price} />
                {errors.price ? <span className="mt-1 block text-sm text-[#DC2626]">{errors.price}</span> : null}
              </label>
              <label className="block text-sm font-medium">
                Duración (min) *
                <input className={field} inputMode="numeric" onChange={(e) => setF({ duration: e.target.value })} placeholder="45" value={editing.form.duration} />
                {errors.duration ? <span className="mt-1 block text-sm text-[#DC2626]">{errors.duration}</span> : null}
              </label>
            </div>
            <div className="flex items-center gap-3 text-sm font-medium">
              <Switch label="Servicio activo" on={editing.form.isActive} onChange={() => setF({ isActive: !editing.form.isActive })} />
              {editing.form.isActive ? 'Activo' : 'Inactivo'}
            </div>
            {formMsg ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-[#DC2626]" role="alert">{formMsg}</p> : null}
            <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button className={btn} onClick={() => setEditing(null)} type="button">Cancelar</button>
              <button className={`${btnPrimary} sm:!w-auto`} disabled={busy} type="submit">Guardar servicio</button>
            </div>
          </form>
        </Modal>
      ) : null}

      {del ? (
        <Modal onClose={() => setDel(null)} title="Eliminar servicio">
          <p className="mt-2 text-stone-700">¿Estás segura de que querés eliminar este servicio? Las reservas existentes no se verán afectadas.</p>
          <p className="mt-2 font-medium">{del.name}</p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button className={btn} onClick={() => setDel(null)} type="button">Cancelar</button>
            <button className="rounded-xl bg-[#DC2626] px-4 py-3 text-base font-medium text-white hover:brightness-95 disabled:opacity-40" disabled={busy} onClick={() => void confirmDelete()} type="button">
              Eliminar servicio
            </button>
          </div>
        </Modal>
      ) : null}

      {toast ? (
        <div className={`fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-sm rounded-xl px-4 py-3 text-center font-medium text-white shadow-lg ${toast.ok ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}`} role="status">
          {toast.text}
        </div>
      ) : null}
    </>
  );
}
