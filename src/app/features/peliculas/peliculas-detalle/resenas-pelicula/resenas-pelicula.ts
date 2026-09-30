import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { Resena } from '../../../../core/models/resena.interface';

// Muestra las reseñas de una película junto con el promedio de calificaciones
// en estrellas (redondeado al entero más cercano).
@Component({
	imports: [DatePipe, DecimalPipe],
	selector: 'app-resenas-pelicula',
	styleUrl: './resenas-pelicula.css',
	templateUrl: './resenas-pelicula.html',
})
export class ResenasPelicula {
	readonly resenas = input.required<Resena[]>();
	readonly cargando = input(false);
	readonly error = input('');
	readonly promedio = computed(() => {
		const calificaciones = this.resenas()
			.map((resena) => resena.calificacion)
			.filter((calificacion): calificacion is number => typeof calificacion === 'number');
		return calificaciones.length
			? calificaciones.reduce((total, calificacion) => total + calificacion, 0) / calificaciones.length : 0;
	});
	readonly promedioRedondeado = computed(() => Math.round(this.promedio()));

	estrellas(calificacion: number): string {
		const llenas = Math.max(0, Math.min(5, calificacion));
		return `${'★'.repeat(llenas)}${'☆'.repeat(5 - llenas)}`;
	}
}