import Link from 'next/link';

import { SignOutLink } from '@/components/sign-out-link';
import { currentSession } from '@/lib/auth';
import { hasShell, site } from '@/lib/site';

const link =
  'rounded-xl px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-blush hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40';

// Encabezado blanco del prototipo: "SM Masajista" en Georgia ciruela. Los enlaces se editan en `src/lib/site.ts`.
export async function SiteHeader() {
  if (!hasShell()) return null;
  const session = site.accounts ? await currentSession({ admin: false }) : null;
  const links = session ? [...site.nav, ...site.appNav] : site.nav;
  return (
    <header className="border-b border-line/60 bg-white">
      <div className="mx-auto flex max-w-[760px] items-center justify-between gap-3 px-5 py-4">
        <Link
          className="flex min-w-0 items-center gap-2.5 rounded-lg font-display text-[23px] leading-tight text-plum focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          href="/"
        >
          {site.logo ? <img alt="" className="h-9 w-auto" src={site.logo} /> : null}
          <span className="truncate">{site.name}</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1">
          {links.map((l) => (
            <Link className={link} href={l.href} key={l.href}>
              {l.label}
            </Link>
          ))}
          {!site.accounts ? null : session ? (
            <SignOutLink className={link} />
          ) : (
            <Link className={link} href="/login">
              Ingresar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
