import { Injectable, signal } from '@angular/core';
import { Pelicula } from '../models/pelicula.interface';

@Injectable({ providedIn: 'root' })
export class CarruselService {
	private readonly duracionCarrusel = 6000;
	private intervaloCarrusel?: ReturnType<typeof setInterval>;

	readonly peliculas = signal<Pelicula[]>([]);
	readonly indice = signal(0);
	readonly progreso = signal(0);

	/** Devuelve la película correspondiente al índice activo del carrusel. */
	peliculaActual(): Pelicula | undefined {
		return this.peliculas()[this.indice()];
	}

	/** Reemplaza las películas visibles, reinicia el carrusel y comienza la rotación automática. */
	configurar(peliculas: Pelicula[]): void {
		this.detener();
		this.peliculas.set(peliculas.slice(0, 3));
		this.indice.set(0);
		this.progreso.set(0);
		this.iniciar();
	}

	/** Avanza a la película siguiente de forma circular y reinicia el progreso. */
	siguiente(): void {
		const total = this.peliculas().length;
		if (total > 1) {
			this.indice.update((indice) => (indice + 1) % total);
			this.progreso.set(0);
		}
	}

	/** Retrocede a la película anterior de forma circular y reinicia el progreso. */
	anterior(): void {
		const total = this.peliculas().length;
		if (total > 1) {
			this.indice.update((indice) => (indice - 1 + total) % total);
			this.progreso.set(0);
		}
	}

	/** Selecciona un índice válido del carrusel y reinicia su progreso. */
	irA(indice: number): void {
		if (indice >= 0 && indice < this.peliculas().length) {
			this.indice.set(indice);
			this.progreso.set(0);
		}
	}

	/** Detiene el temporizador de avance automático si está activo. */
	detener(): void {
		if (this.intervaloCarrusel) {
			clearInterval(this.intervaloCarrusel);
			this.intervaloCarrusel = undefined;
		}
	}

	/** Inicia el avance automático y actualiza el indicador de progreso periódicamente. */
	private iniciar(): void {
		if (this.peliculas().length < 2) {
			return;
		}

		this.intervaloCarrusel = setInterval(() => {
			const incremento = (100 / this.duracionCarrusel) * 100;
			if (this.progreso() + incremento >= 100) {
				this.siguiente();
				return;
			}
			this.progreso.update((progreso) => progreso + incremento);
		}, 100);
	}
}