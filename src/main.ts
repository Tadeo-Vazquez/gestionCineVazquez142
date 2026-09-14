import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Punto de entrada: crea el componente raíz y arranca toda la aplicación Angular.
// appConfig aporta servicios globales, como el router y el manejo de errores.
bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
