'use client';

import { useRouter } from 'next/navigation';

import { signOut } from '@/lib/auth-client';

// "Salir" del encabezado (misma acción que el botón de plantilla, en español y con el estilo del sitio).
export function SignOutLink({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      className={className}
      onClick={() => {
        void signOut().then(() => {
          router.push('/');
          router.refresh();
        });
      }}
      type="button"
    >
      Salir
    </button>
  );
}
