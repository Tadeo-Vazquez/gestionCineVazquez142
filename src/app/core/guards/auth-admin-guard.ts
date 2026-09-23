import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

export const authAdminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const user = await auth.getUser();
  const role = user?.app_metadata?.['role'];

  if (typeof role === 'string' && role.trim().toLowerCase() === 'admin') {
    return true;
  }

  if (!user) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  return router.createUrlTree(['/peliculas']);
};
