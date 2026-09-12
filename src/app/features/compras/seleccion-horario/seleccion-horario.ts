import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Funcion, FuncionService } from '../../../core/services/funcion';
import { Funcion as FuncionModel } from '../../../core/models/funcion.interface';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaService } from '../../../core/services/pelicula';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { traducirFecha } from '../../../shared/utils/fecha-format';

@Component({
  imports: [ConfirmModal, DatePipe, DecimalPipe, RouterLink],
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
    this.peliculaId = this.route.snapshot.paramMap.get('id') ?? '';
    if (!this.peliculaId) {
      this.error.set('No encontramos la película seleccionada.');
      this.cargando.set(false);
      return;
    }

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
    return this.funciones().filter((funcion) =>
      (!this.filtroFormato() || funcion.formato === this.filtroFormato()) &&
      (!this.filtroAudio() || funcion.audio === this.filtroAudio()) &&
      (funcion.fecha_hora_inicio > new Date().toISOString()) ,
    );
  }

  traducirFecha(fecha: string, incluirDia = true): string {
    return traducirFecha(fecha, incluirDia);
  }

  seleccionar(funcion: FuncionModel): void {
    this.funcionSeleccionada.set(funcion);
  }

  continuar(): void {
    const funcion = this.funcionSeleccionada();
    if (!funcion) return;

    this.router.navigate(['/compras', this.peliculaId, 'butacas'], {
      queryParams: { funcionId: funcion.id },
    });
  }
}
