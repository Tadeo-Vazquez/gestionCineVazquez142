import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Funcion, FuncionService } from '../../../core/services/funcion';
import { Funcion as FuncionModel } from '../../../core/models/funcion.interface';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaService } from '../../../core/services/pelicula';
import { esPreventaVigente, obtenerPrecioBaseEntrada } from '../../../core/utils/precio-entrada';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { TraducirFechaPipe } from '../../../shared/pipes/traducir-fecha.pipe';

@Component({
  imports: [ConfirmModal, DatePipe, DecimalPipe, RouterLink, TraducirFechaPipe],
  selector: 'app-seleccion-horario',
  styleUrl: './seleccion-horario.css',
  templateUrl: './seleccion-horario.html',
})
export class SeleccionHorario implements OnInit {
  readonly pelicula = signal<Pelicula | null>(null);
  readonly funciones = signal<FuncionModel[]>([]);
  readonly funcionSeleccionada = signal<FuncionModel | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly filtroFormato = signal('');
  readonly filtroAudio = signal('');
  private peliculaId = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly peliculaService: PeliculaService,
    private readonly funcionService: Funcion,
  ) {}

  ngOnInit(): void {
	// Se obtiene el id de la película desde el segmento dinámico de la ruta.
    this.peliculaId = this.route.snapshot.paramMap.get('id') ?? '';
    if (!this.peliculaId) {
      this.error.set('No encontramos la película seleccionada.');
      this.cargando.set(false);
      return;
    }

    // Película y funciones son independientes, por eso se solicitan en paralelo.
    Promise.all([
      this.peliculaService.obtenerPorId(this.peliculaId),
      this.funcionService.listarPorPelicula(this.peliculaId),
    ]).then(([pelicula, funciones]) => {
      this.pelicula.set(pelicula);
      this.funciones.set(funciones);
    }, () => this.error.set('No pudimos cargar las funciones de esta película.'))
      .finally(() => this.cargando.set(false));
  }

  funcionesFiltradas(): FuncionModel[] {
	// El filtro combina preferencias del usuario y descarta funciones ya iniciadas.
    const ahora = new Date();
    const ahoraComoHorario = Date.UTC(
      ahora.getFullYear(), ahora.getMonth(), ahora.getDate(),
      ahora.getHours(), ahora.getMinutes(), ahora.getSeconds(), ahora.getMilliseconds(),
    );
    return this.funciones().filter((funcion) =>
      (!this.filtroFormato() || funcion.formato === this.filtroFormato()) &&
      (!this.filtroAudio() || funcion.audio === this.filtroAudio()) &&
      (new Date(funcion.fecha_hora_inicio).getTime() > ahoraComoHorario),
    );
  }

  seleccionar(funcion: FuncionModel): void {
    this.funcionSeleccionada.set(funcion);
  }

  precioBase(funcion: FuncionModel): number {
    return obtenerPrecioBaseEntrada(funcion.precio_base, this.pelicula());
  }

  esPreventa(): boolean {
    return esPreventaVigente(this.pelicula());
  }

  continuar(): void {
    const funcion = this.funcionSeleccionada();
    if (!funcion) return;

	// El id de la función viaja como query param hasta la pantalla de butacas.
    this.router.navigate(['/compras', this.peliculaId, 'butacas'], {
      queryParams: { funcionId: funcion.id },
    });
  }
}
