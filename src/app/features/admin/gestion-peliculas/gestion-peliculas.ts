import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EstadoPelicula, Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaDraft, PeliculaService } from '../../../core/services/pelicula';

@Component({
  imports: [FormsModule],
  selector: 'app-gestion-peliculas',
  styleUrl: './gestion-peliculas.css',
  templateUrl: './gestion-peliculas.html',
})
export class GestionPeliculas implements OnInit {
  readonly peliculas = signal<Pelicula[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly estados: EstadoPelicula[] = ['cartelera', 'proximamente', 'finalizada'];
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
  };
  formulario: PeliculaDraft = { ...this.formularioInicial };
  editandoId: string | null = null;

  constructor(private readonly peliculaService: PeliculaService) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.peliculaService.listar(undefined, false).then(
      (peliculas) => this.peliculas.set(peliculas),
      () => this.error.set('No pudimos cargar las películas.'),
    ).finally(() => this.cargando.set(false));
  }

  editar(pelicula: Pelicula): void {
    this.editandoId = pelicula.id;
    this.formulario = { ...pelicula };
    this.mensaje.set('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelar(): void {
    this.editandoId = null;
    this.formulario = { ...this.formularioInicial };
  }

  guardar(): void {
    this.guardando.set(true);
    this.error.set('');
    const operacion = this.editandoId
      ? this.peliculaService.actualizar(this.editandoId, this.formulario)
      : this.peliculaService.crear(this.formulario);

    operacion.then(() => {
      this.mensaje.set(this.editandoId ? 'Película actualizada.' : 'Película creada.');
      this.cancelar();
      this.cargar();
    }, () => this.error.set('No se pudo guardar la película. Revisa los datos e intenta nuevamente.'))
      .finally(() => this.guardando.set(false));
  }
}
