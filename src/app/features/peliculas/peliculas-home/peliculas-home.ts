import { Component, inject, OnDestroy, OnInit, signal , HostListener  } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { CarruselService } from '../../../core/services/carrusel';
import { PeliculaService } from '../../../core/services/pelicula';
import { PeliculaCard } from '../../../shared/pelicula-card/pelicula-card';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { SearchBar } from '../../../shared/search-bar/search-bar';

@Component({
  imports: [ConfirmModal, PeliculaCard, RouterLink],
  selector: 'app-peliculas-home',
  styleUrl: './peliculas-home.css',
  templateUrl: './peliculas-home.html',
})
export class PeliculasHome implements OnDestroy, OnInit {
  readonly peliculas = signal<Pelicula[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly filtroBusqueda = signal('');
  readonly filtroGenero = signal('');

  private readonly peliculaService = inject(PeliculaService);
  public readonly carrusel = inject(CarruselService);

  ngOnInit(): void {
    this.peliculaService.listar().then(
      (peliculas) => {
        this.peliculas.set(peliculas);
        this.carrusel.configurar(this.enCarteleraDe(peliculas));
      },
      () => this.error.set('No pudimos cargar las películas.'),
    ).finally(() => this.cargando.set(false));
  }

  ngOnDestroy(): void {
    this.carrusel.detener();
  }

  enCartelera(): Pelicula[] {
    return this.enCarteleraDe(this.peliculas());
  }

  proximamente(): Pelicula[] {
    return this.peliculas().filter((pelicula) => pelicula.estado === 'proximamente');
  }

  private enCarteleraDe(peliculas: Pelicula[]): Pelicula[] {
    return peliculas.filter((pelicula) => pelicula.estado === 'cartelera');
  }

  private yaHizoScroll = false;

  @HostListener('window:wheel', ['$event'])
  onWheel(event: WheelEvent) {
    if (this.yaHizoScroll || event.deltaY <= 0) {
      return;
    }

    const peliculasListado = document.getElementById('peliculasListado');

    if (!peliculasListado) {
      return;
    }

    this.yaHizoScroll = true;

    peliculasListado.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }


}
