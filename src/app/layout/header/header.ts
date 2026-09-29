import { Component, CUSTOM_ELEMENTS_SCHEMA, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { Notificacion, NotificacionService } from '../../core/services/notificacion';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class Header {
  readonly authService = inject(Auth);
  readonly esAdmin = input(false);
  readonly esEmpleado = input(false);
  readonly notificaciones = signal<Notificacion[]>([]);
  readonly mostrarNotificaciones = signal(false);
  private readonly notificacionService = inject(NotificacionService);
  private readonly router = inject(Router);

  constructor() {
    // Solo carga notificaciones para el header público.
    effect(() => {
      if (this.esAdmin() || this.esEmpleado()) {
        this.notificaciones.set([]);
        this.mostrarNotificaciones.set(false);
        return;
      }

      const usuario = this.authService.currentUser();
      if (!usuario) {
        this.notificaciones.set([]);
        this.mostrarNotificaciones.set(false);
        return;
      }

      void this.cargarNotificaciones(usuario.id);
    });
  }

  get noLeidas(): number {
    // El contador se calcula a partir del estado actual, sin duplicar información.
    return this.notificaciones().filter((notificacion) => !notificacion.leida).length;
  }

  private async cargarNotificaciones(usuarioId: string): Promise<void> {
    try {
      // Primero se generan preventas pendientes y luego se consulta la bandeja del usuario.
      await this.notificacionService.sincronizarPreventas();
      this.notificaciones.set(await this.notificacionService.listar(usuarioId));
    } catch (error) {
      console.error('No se pudieron cargar las notificaciones.', error);
    }
  }

  async marcarComoLeida(notificacion: Notificacion): Promise<void> {
    const usuario = this.authService.currentUser();
    if (!usuario || notificacion.leida) return;

    // Se actualiza la base y después el signal para reflejar el cambio inmediatamente.
    await this.notificacionService.marcarComoLeida(usuario.id, notificacion.id);
    this.notificaciones.update((actuales) => actuales.map((actual) =>
      actual.id === notificacion.id ? { ...actual, leida: true } : actual,
    ));
  }

  async eliminarNotificacion(notificacion: Notificacion, event: Event): Promise<void> {
    event.stopPropagation();
    const usuario = this.authService.currentUser();
    if (!usuario) return;

    try {
      await this.notificacionService.eliminar(usuario.id, notificacion.id);
      this.notificaciones.update((actuales) =>
        actuales.filter((actual) => actual.id !== notificacion.id),
      );
    } catch (error) {
      console.error('No se pudo eliminar la notificacion.', error);
    }
  }

  logout() {
    // Cierra la sesión en Supabase y lleva al usuario a la pantalla pública de login.
    this.authService.signOut();
    this.router.navigate(['/login']);
  }
}
