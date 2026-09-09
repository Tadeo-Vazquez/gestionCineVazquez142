import { Injectable, signal } from '@angular/core';
import { Pelicula } from '../models/pelicula.interface';

@Injectable({ providedIn: 'root' })
export class CarruselService {
	private readonly duracionCarrusel = 6000;
	private intervaloCarrusel?: ReturnType<typeof setInterval>;

	readonly peliculas = signal<Pelicula[]>([]);
	readonly indice = signal(0);
	readonly progreso = signal(0);

	peliculaActual(): Pelicula | undefined {
		return this.peliculas()[this.indice()];
	}

	configurar(peliculas: Pelicula[]): void {
		this.detener();
		this.peliculas.set(this.mezclar(peliculas).slice(0, 5));
		this.indice.set(0);
		this.progreso.set(0);
		this.iniciar();
	}

	siguiente(): void {
		const total = this.peliculas().length;
		if (total > 1) {
			this.indice.update((indice) => (indice + 1) % total);
			this.progreso.set(0);
		}
	}

	anterior(): void {
		const total = this.peliculas().length;
		if (total > 1) {
			this.indice.update((indice) => (indice - 1 + total) % total);
			this.progreso.set(0);
		}
	}

	irA(indice: number): void {
		if (indice >= 0 && indice < this.peliculas().length) {
			this.indice.set(indice);
			this.progreso.set(0);
		}
	}

	detener(): void {
		if (this.intervaloCarrusel) {
			clearInterval(this.intervaloCarrusel);
			this.intervaloCarrusel = undefined;
		}
	}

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

	private mezclar(peliculas: Pelicula[]): Pelicula[] {
		return [...peliculas].sort(() => Math.random() - 0.5);
	}
}