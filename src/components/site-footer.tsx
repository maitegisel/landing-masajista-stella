import { PHONE, PHONE_TEL } from '@/lib/booking';
import { hasShell, site } from '@/lib/site';

// Pie del sitio: nombre, dirección y teléfono de Stella.
export function SiteFooter() {
  if (!hasShell()) return null;
  return (
    <footer className="mt-10 border-t border-line/60 bg-white py-8 text-center text-sm text-stone-600">
      <div className="mx-auto max-w-[760px] px-5">
        <p className="font-display text-lg text-plum">{site.name}</p>
        <p className="mt-1">Figueroa Alcorta 747 · Godoy Cruz · Mendoza</p>
        <p className="mt-1">
          <a className="font-medium text-brand hover:underline" href={`tel:${PHONE_TEL}`}>
            {PHONE}
          </a>
        </p>
        <p className="mt-3 text-xs text-stone-500">
          © {new Date().getFullYear()} {site.name}
        </p>
      </div>
    </footer>
  );
}
