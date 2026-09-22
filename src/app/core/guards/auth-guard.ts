import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);

  // Se consulta Supabase antes de permitir el acceso; la decisión no depende
  // únicamente del estado local del navegador.
  const user = await auth.getUser();

  if (user) {
    return true;
  }

  // Se conserva la URL solicitada para volver después de iniciar sesión.
  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url },
  });
};
