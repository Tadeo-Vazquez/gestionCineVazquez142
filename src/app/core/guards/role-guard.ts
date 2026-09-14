import { CanActivateFn } from '@angular/router';

export const roleGuard: CanActivateFn = (route, state) => {
  // La ruta entrega los roles permitidos mediante route.data.roles.
  // La validación todavía no está implementada: por ahora el guard siempre permite continuar.
  return true;
};
