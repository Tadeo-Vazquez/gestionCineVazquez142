import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminHeading } from '../../../shared/admin/admin-heading';
import { AuditoriaService } from '../../../core/services/auditoria';
import { EstadoPelicula, Genero, Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaDraft, PeliculaService } from '../../../core/services/pelicula';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';

const RESTRICCIONES = ['ATP', '+13', '+18'] as const;
type VistaPeliculas = 'menu' | 'crear' | 'ver';

@Component({
  imports: [FormsModule, AdminHeading, ConfirmDialog],
  selector: 'app-gestion-peliculas',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-peliculas.css'],
  templateUrl: './gestion-peliculas.html',
})
export class GestionPeliculas implements OnInit {
  readonly vista = signal<VistaPeliculas>('menu');
  readonly peliculas = signal<Pelicula[]>([]);
  readonly pagina = signal(1);
  readonly elementosPorPagina = 8;
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.peliculas().length / this.elementosPorPagina)));
  readonly paginas = computed(() => Array.from({ length: this.totalPaginas() }, (_, indice) => indice + 1));
  readonly peliculasVisibles = computed(() => {
    const inicio = (this.pagina() - 1) * this.elementosPorPagina;
    return this.peliculas().slice(inicio, inicio + this.elementosPorPagina);
  });
  readonly generosDisponibles = signal<Genero[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly confirmandoEliminacion = signal(false);
  readonly peliculaPendienteNombre = signal('');
  private peliculaPendiente: Pelicula | null = null;
  readonly actualizandoDestacada = signal<string | null>(null);
  readonly rankingVentas = signal<{ pelicula_id: string; titulo: string; entradas: number }[]>([]);
  readonly estados: EstadoPelicula[] = ['cartelera', 'proximamente', 'finalizada'];
  readonly restricciones = RESTRICCIONES;
  readonly formularioInicial: PeliculaDraft = {
    titulo: '',
    sinopsis: '',
    poster_url: '',
    duracion_minutos: 120,
    fecha_estreno: new Date().toISOString().slice(0, 10),
    estado: 'proximamente',
    restriccion_edad: 'ATP',
    preventa_habilitada: false,
    dias_preventa: 7,
    precio_regular: 5000,
    precio_preventa: null,
    visible: true,
    destacada: false,
  };
  formulario: PeliculaDraft = { ...this.formularioInicial };
  generosSeleccionados: string[] = [];
  editandoId: string | null = null;

  constructor(
    private readonly peliculaService: PeliculaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  ngOnInit(): void {
    this.cargar();
    this.peliculaService.obtenerGeneros().then((generos) => this.generosDisponibles.set(generos));
    this.peliculaService.obtenerRankingVentas().then((ranking) => this.rankingVentas.set(ranking.slice(0, 3)));
  }

  cargar(): void {
    this.cargando.set(true);
		this.pagina.set(1);
    this.peliculaService.listar(undefined, false).then(
      (peliculas) => this.peliculas.set(peliculas),
      () => this.error.set('No pudimos cargar las películas.'),
    ).finally(() => this.cargando.set(false));
  }

  irA(pagina: number): void {
    this.pagina.set(Math.min(Math.max(1, pagina), this.totalPaginas()));
  }

  mostrarVista(vista: VistaPeliculas): void {
    this.vista.set(vista);
    if (vista !== 'crear') this.editandoId = null;
  }

  volverAlMenu(): void {
    this.vista.set('menu');
    this.editandoId = null;
  }

  paginaAnterior(): void {
    this.irA(this.pagina() - 1);
  }

  paginaSiguiente(): void {
    this.irA(this.pagina() + 1);
  }

  estaDestacada(peliculaId: string): boolean {
    return this.peliculas().find((pelicula) => pelicula.id === peliculaId)?.destacada ?? false;
  }

  async alternarDestacada(peliculaId: string, destacada: boolean): Promise<void> {
    this.actualizandoDestacada.set(peliculaId);
    this.error.set('');

    try {
      await this.peliculaService.actualizarDestacada(peliculaId, destacada);
      this.peliculas.update((peliculas) => peliculas.map((pelicula) =>
        pelicula.id === peliculaId ? { ...pelicula, destacada } : pelicula,
      ));
      this.mensaje.set(destacada ? 'Película marcada como destacada.' : 'Película quitada de destacadas.');
      await this.auditoria.registrar(
        destacada ? 'Película marcada como destacada' : 'Película quitada de destacadas',
        peliculaId,
      );
    } catch {
      this.error.set('No se pudo actualizar el estado destacado.');
    } finally {
      this.actualizandoDestacada.set(null);
    }
  }

  editar(pelicula: Pelicula): void {
    this.vista.set('ver');
    this.editandoId = pelicula.id;
    this.formulario = { ...pelicula };
    this.generosSeleccionados = (pelicula.generos ?? []).map((genero) => genero.id);
    this.mensaje.set('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelar(): void {
    this.editandoId = null;
    this.formulario = { ...this.formularioInicial };
    this.generosSeleccionados = [];
  }

  alternarGenero(id: string, marcado: boolean): void {
    this.generosSeleccionados = marcado
      ? [...this.generosSeleccionados, id]
      : this.generosSeleccionados.filter((generoId) => generoId !== id);
  }

  guardar(): void {
    this.guardando.set(true);
    this.error.set('');
    const operacion = this.editandoId
      ? this.peliculaService.actualizar(this.editandoId, this.formulario)
      : this.peliculaService.crear(this.formulario);

    operacion.then(async (pelicula) => {
      await this.peliculaService.asignarGeneros(pelicula.id, this.generosSeleccionados);
      await this.auditoria.registrar(
        this.editandoId ? 'Actualización de película' : 'Creación de película',
        pelicula.titulo,
      );
      this.mensaje.set(this.editandoId ? 'Película actualizada.' : 'Película creada.');
      this.cancelar();
      this.cargar();
    }, () => this.error.set('No se pudo guardar la película. Revisa los datos e intenta nuevamente.'))
      .finally(() => this.guardando.set(false));
  }

  async eliminar(pelicula: Pelicula): Promise<void> {
    this.peliculaPendiente = pelicula;
    this.peliculaPendienteNombre.set(pelicula.titulo);
    this.confirmandoEliminacion.set(true);
  }

  cancelarEliminacion(): void {
    this.peliculaPendiente = null;
    this.peliculaPendienteNombre.set('');
    this.confirmandoEliminacion.set(false);
  }

  async confirmarEliminacion(): Promise<void> {
    const pelicula = this.peliculaPendiente;
    this.cancelarEliminacion();
    if (!pelicula) return;
    try {
      await this.peliculaService.eliminar(pelicula.id);
      await this.auditoria.registrar('Eliminación de película', pelicula.titulo);
      this.mensaje.set('Película eliminada.');
      this.cargar();
    } catch {
      this.error.set('No se pudo eliminar la película.');
    }
  }

}

