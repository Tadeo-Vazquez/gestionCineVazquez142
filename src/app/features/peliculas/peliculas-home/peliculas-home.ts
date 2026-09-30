import { Component, inject, OnDestroy, OnInit, signal , HostListener  } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pelicula } from '../../../core/models/pelicula.interface';
import { CarruselService } from '../../../core/services/carrusel';
import { PeliculaService } from '../../../core/services/pelicula';
import { PeliculaCard } from '../../../shared/pelicula-card/pelicula-card';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { SearchBar } from '../../../shared/search-bar/search-bar';

// Pantalla de inicio: separa películas en cartelera/próximamente y arma un
// carrusel con las más vendidas en cartelera. También autodesplaza la página
// al listado la primera vez que el usuario hace scroll con la rueda del mouse.
@Component({
  imports: [ConfirmModal, PeliculaCard, RouterLink],
  selector: 'app-peliculas-home',
  styleUrl: './peliculas-home.css',
  templateUrl: './peliculas-home.html',
})
export class PeliculasHome implements OnDestroy, OnInit {
  // Signals representan el estado que la plantilla muestra y actualizan la vista automáticamente.
  readonly peliculas = signal<Pelicula[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly filtroBusqueda = signal('');
  readonly filtroGenero = signal('');

  private readonly peliculaService = inject(PeliculaService);
  public readonly carrusel = inject(CarruselService);

  ngOnInit(): void {
    // La pantalla carga películas una sola vez al inicializarse.
    this.peliculaService.listar().then(
      async (peliculas) => {
        this.peliculas.set(peliculas);
        const masVendidas = await this.peliculaService.obtenerTopVendidasEnCartelera(peliculas);
        this.carrusel.configurar(masVendidas);
      },
      () => this.error.set('No pudimos cargar las películas.'),
    ).finally(() => this.cargando.set(false));
  }

  ngOnDestroy(): void {
    // Detener el carrusel evita que siga ejecutándose cuando se cambia de ruta.
    this.carrusel.detener();
  }

  enCartelera(): Pelicula[] {
    return this.enCarteleraDe(this.peliculas());
  }

  proximamente(): Pelicula[] {
    return this.peliculas().filter((pelicula) => pelicula.estado === 'proximamente');
  }

  private enCarteleraDe(peliculas: Pelicula[]): Pelicula[] {
	// Mantiene la lógica de clasificación en un único lugar.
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
