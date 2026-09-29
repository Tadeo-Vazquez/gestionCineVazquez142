import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Footer } from './layout/footer/footer';
import { Header } from './layout/header/header';

@Component({
  // El componente raíz conserva la estructura común y cambia solo el contenido del router-outlet.
  imports: [Footer, Header, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  readonly esAdmin = signal(false);
  readonly esEmpleado = signal(false);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.esAdmin.set(this.router.url.startsWith('/admin'));
    this.esEmpleado.set(this.router.url.startsWith('/empleado'));
    const subscription = this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
    ).subscribe((evento) => {
      this.esAdmin.set(evento.urlAfterRedirects.startsWith('/admin'));
      this.esEmpleado.set(evento.urlAfterRedirects.startsWith('/empleado'));
    });
    this.destroyRef.onDestroy(() => subscription.unsubscribe());
  }
}
