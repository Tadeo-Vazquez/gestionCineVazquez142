import { CanActivateFn } from '@angular/router';

export const authGuard: CanActivateFn = (route, state) => {
  // Este guard está conectado a las rutas privadas. Actualmente es un placeholder
  // y siempre permite el acceso; debería consultar Auth antes de devolver true.
  return true;
};
