import { Component, OnInit, signal } from '@angular/core';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { PeliculaService } from '../../../core/services/pelicula';
import { PeliculaCard } from '../../../shared/pelicula-card/pelicula-card';

@Component({
  imports: [PeliculaCard],
  selector: 'app-proximamente',
  styleUrl: './proximamente.css',
  templateUrl: './proximamente.html',
})
export class Proximamente implements OnInit {
  readonly peliculas = signal<Pelicula[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');

  constructor(private readonly peliculaService: PeliculaService) {}

  ngOnInit(): void {
    this.peliculaService.listar('proximamente').then(
      (peliculas) => this.peliculas.set(peliculas),
      () => this.error.set('No pudimos cargar los próximos estrenos.'),
    ).finally(() => this.cargando.set(false));
  }
}
