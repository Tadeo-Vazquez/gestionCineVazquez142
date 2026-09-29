import { DatePipe } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { Resena } from '../../../core/models/resena.interface';
import { PeliculaService } from '../../../core/services/pelicula';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { ResenasPelicula } from './resenas-pelicula/resenas-pelicula';

@Component({
  imports: [ConfirmModal, DatePipe, RouterLink, ResenasPelicula],
  selector: 'app-peliculas-detalle',
  styleUrl: './peliculas-detalle.css',
  templateUrl: './peliculas-detalle.html',
})
export class PeliculasDetalle implements OnInit {
  readonly pelicula = signal<Pelicula | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly resenas = signal<Resena[]>([]);
  readonly cargandoResenas = signal(false);
  readonly errorResenas = signal('');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly peliculaService: PeliculaService,
  ) {}

  ngOnInit(): void {
    // El id dinámico de la URL indica qué película debe consultarse.
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('No encontramos esa película.');
      this.cargando.set(false);
      return;
    }

    this.peliculaService.obtenerPorId(id).then(
      async (pelicula) => {
        this.pelicula.set(pelicula);
        if (pelicula.estado !== 'cartelera') return;

        this.cargandoResenas.set(true);
        try {
          this.resenas.set(await this.peliculaService.listarResenas(pelicula.id));
        } catch (error) {
          this.errorResenas.set(error instanceof Error ? error.message : 'No se pudieron cargar las reseñas.');
        } finally {
          this.cargandoResenas.set(false);
        }
      },
      () => this.error.set('No encontramos esa película.'),
    ).finally(() => this.cargando.set(false));
  }
}
