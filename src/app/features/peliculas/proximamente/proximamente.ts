import { Component, OnInit, signal } from '@angular/core';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { Auth } from '../../../core/services/auth';
import { AlertaPeliculaService } from '../../../core/services/alerta-pelicula';
import { PeliculaService } from '../../../core/services/pelicula';
import { PeliculaCard } from '../../../shared/pelicula-card/pelicula-card';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { SearchBar } from '../../../shared/search-bar/search-bar';
import { filtrarPeliculas, obtenerGenerosUnicos } from '../../../shared/utils/pelicula-filter';

@Component({
  imports: [ConfirmModal, PeliculaCard, SearchBar],
  selector: 'app-proximamente',
  styleUrl: './proximamente.css',
  templateUrl: './proximamente.html',
})
export class Proximamente implements OnInit {
  readonly peliculas = signal<Pelicula[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly filtroBusqueda = signal('');
  readonly filtroGenero = signal('');
  readonly suscripciones = signal<Set<string>>(new Set());
  readonly alertaEnCurso = signal<string | null>(null);
  readonly mensajeAlerta = signal('');
  
  constructor(
    private readonly peliculaService: PeliculaService,
    private readonly alertaService: AlertaPeliculaService,
    private readonly auth: Auth,
  ) {}

  
  ngOnInit(): void {
    this.peliculaService.listar('proximamente').then(
      async (peliculas) => {
        this.peliculas.set(peliculas);
        const usuario = await this.auth.getUser();
        if (usuario) {
          const ids = await this.alertaService.listarSuscripciones(usuario.id, peliculas.map((pelicula) => pelicula.id));
          this.suscripciones.set(new Set(ids));
        }
      },
      () => this.error.set('No pudimos cargar los próximos estrenos.'),
    ).finally(() => this.cargando.set(false));
  }

  tieneAlerta(peliculaId: string): boolean {
    return this.suscripciones().has(peliculaId);
  }

  preventaHabilitada(peliculaId: string): boolean {
    return this.peliculas().some((pelicula) =>
      pelicula.id === peliculaId && pelicula.preventa_habilitada,
    );
  }

  async alternarAlerta(peliculaId: string): Promise<void> {
    if (this.preventaHabilitada(peliculaId)) return;

    const usuario = this.auth.currentUser();
    if (!usuario) {
      this.mensajeAlerta.set('Iniciá sesión para activar una alerta.');
      return;
    }

    this.alertaEnCurso.set(peliculaId);
    this.mensajeAlerta.set('');
    try {
      if (this.tieneAlerta(peliculaId)) {
        await this.alertaService.cancelar(usuario.id, peliculaId);
        this.suscripciones.update((actuales) => {
          const actualizadas = new Set(actuales);
          actualizadas.delete(peliculaId);
          return actualizadas;
        });
      } else {
        await this.alertaService.suscribirse(usuario.id, peliculaId);
        this.suscripciones.update((actuales) => new Set(actuales).add(peliculaId));
      }
    } catch {
      this.mensajeAlerta.set('No pudimos actualizar la alerta. Intentá nuevamente.');
    } finally {
      this.alertaEnCurso.set(null);
    }
  }

  peliculasFiltradas(): Pelicula[] {
    return filtrarPeliculas(this.peliculas(), this.filtroBusqueda(), this.filtroGenero());
  }

  generosDisponibles() {
    return obtenerGenerosUnicos(this.peliculas());
  }
}
