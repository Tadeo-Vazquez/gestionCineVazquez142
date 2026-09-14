import { CanActivateFn } from '@angular/router';

export const authAdminGuard: CanActivateFn = (route, state) => {
  // Guard reservado para proteger vistas administrativas; actualmente es un placeholder.
  return true;
};
