import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    // Permite informar errores no controlados que ocurran en el navegador.
    provideBrowserGlobalErrorListeners(),
    // Registra la tabla de rutas para que Angular cambie la vista sin recargar la página.
    provideRouter(routes)
  ]
};
