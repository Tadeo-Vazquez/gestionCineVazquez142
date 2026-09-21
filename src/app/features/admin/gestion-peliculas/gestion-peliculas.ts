import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminNav } from '../../../shared/admin/admin-nav';
import { AuditoriaService } from '../../../core/services/auditoria';
import { EstadoPelicula, Genero, Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaDraft, PeliculaService } from '../../../core/services/pelicula';

const RESTRICCIONES = ['ATP', '+13', '+18'] as const;

@Component({
  imports: [FormsModule, AdminNav],
  selector: 'app-gestion-peliculas',
  styleUrls: ['../../../shared/admin/admin-shared.css', './gestion-peliculas.css'],
  templateUrl: './gestion-peliculas.html',
})
export class GestionPeliculas implements OnInit {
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

  paginaAnterior(): void {
    this.irA(this.pagina() - 1);
  }

  paginaSiguiente(): void {
    this.irA(this.pagina() + 1);
  }

  editar(pelicula: Pelicula): void {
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
    if (!confirm(`¿Eliminar "${pelicula.titulo}"? Esta acción no se puede deshacer.`)) return;
    try {
      await this.peliculaService.eliminar(pelicula.id);
      await this.auditoria.registrar('Eliminación de película', pelicula.titulo);
      this.mensaje.set('Película eliminada.');
      this.cargar();
    } catch {
      this.error.set('No se pudo eliminar la película.');
    }
  }

  async marcarMasVendidas(): Promise<void> {
    const top3 = this.rankingVentas().slice(0, 3).map((fila) => fila.pelicula_id);
    await this.peliculaService.marcarDestacadas(top3);
    await this.auditoria.registrar('Actualización de destacadas', `Top 3 por ventas`);
    this.mensaje.set('Se marcaron las 3 películas más vendidas como destacadas.');
    this.cargar();
  }
}

