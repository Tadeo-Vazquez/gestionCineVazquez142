import { Component, OnInit, signal } from '@angular/core';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaService } from '../../../core/services/pelicula';
import { PeliculaCard } from '../../../shared/pelicula-card/pelicula-card';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';

@Component({
  imports: [ConfirmModal, PeliculaCard],
  selector: 'app-cartelera',
  styleUrl: './cartelera.css',
  templateUrl: './cartelera.html',
})
export class Cartelera implements OnInit {
  readonly peliculas = signal<Pelicula[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');

  constructor(private readonly peliculaService: PeliculaService) {}

  ngOnInit(): void {
    this.peliculaService.listar('cartelera').then(
      (peliculas) => this.peliculas.set(peliculas),
      () => this.error.set('No pudimos cargar la cartelera. Intenta nuevamente en unos segundos.'),
    ).finally(() => this.cargando.set(false));
  }
}
