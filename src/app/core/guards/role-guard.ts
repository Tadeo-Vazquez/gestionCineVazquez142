import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

export const roleGuard: CanActivateFn = async (route) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const roles = route.data['roles'] as string[] | undefined;

  // El rol permitido se configura en la ruta y Auth lo valida contra perfiles.
  // RLS sigue siendo la protección real de los datos en Supabase.
  if (roles?.length && await auth.hasRole(roles)) {
    return true;
  }

  return router.createUrlTree(['/peliculas']);
};
