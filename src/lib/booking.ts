// Reglas compartidas (cliente y servidor) de SM Masajista. Horario de Mendoza (UTC-3, sin cambio horario).
export const SERVICES = [
  { name: 'Masaje tailandés', min: 45, price: 22 },
  { name: 'Masajes estéticos', min: 30, price: 15 },
  { name: 'Drenaje linfático corporal', min: 60, price: 35 },
  { name: 'Masajes holísticos', min: 90, price: 65 },
  { name: 'Masajes descontracturantes y sedativos', min: 45, price: 30 },
  { name: 'Reflexología podal', min: 30, price: 25 },
] as const;

export const STATES = ['Pendiente', 'Confirmada', 'Completada', 'Cancelada', 'No show'] as const;
export type Status = (typeof STATES)[number];
export const isActive = (s: string) => s === 'Pendiente' || s === 'Confirmada';

export const PHONE = '2613 423844';
export const PHONE_TEL = '+542613423844';

/** Duración ocupada: se redondea a tramos de 30 min. */
export const blockMin = (service: number) => Math.ceil(SERVICES[service].min / 30) * 30;

/** Hora actual en Mendoza. */
export function nowMendoza() {
  const d = new Date(Date.now() - 3 * 3600_000);
  const date = d.toISOString().slice(0, 10);
  return { date, min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export const parseDate = (d: string) => new Date(`${d}T12:00:00Z`);
export const weekday = (d: string) => parseDate(d).getUTCDay();
export function shiftDate(d: string, n: number) {
  const x = parseDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export const formatDate = (d: string) =>
  parseDate(d).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const formatTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const digits = (x: string) => String(x).replace(/\D/g, '');

/** Franjas de atención: Mar–Vie 10–14 y 16–20, Sáb 9–14, Dom–Lun cerrado. */
export function windows(date: string): [number, number][] {
  const w = weekday(date);
  if (w === 0 || w === 1) return [];
  return w === 6 ? [[540, 840]] : [[600, 840], [960, 1200]];
}

/** Horarios de inicio posibles para un servicio; `taken` = tramos de 30 min ya ocupados ese día. */
export function daySlots(date: string, service: number, taken: readonly number[]) {
  const now = nowMendoza();
  const block = blockMin(service);
  return windows(date).flatMap(([a, b]) =>
    Array.from({ length: (b - a) / 30 }, (_, j) => {
      const t = a + j * 30;
      let ok = date >= now.date && !(date === now.date && t <= now.min) && t + block <= b;
      for (let x = t; ok && x < t + block; x += 30) if (taken.includes(x)) ok = false;
      return { t, ok };
    }),
  );
}

export const cells = (start: number, service: number) =>
  Array.from({ length: blockMin(service) / 30 }, (_, i) => start + i * 30);

/** Cuántos días hacia delante se puede reservar. */
export const MAX_DAYS_AHEAD = 90;
