import { Component, OnInit, input, output, signal } from '@angular/core';

export interface DatosResena {
	calificacion: number;
	comentario: string;
}

@Component({
	selector: 'app-resena-modal',
	styleUrl: './resena-modal.css',
	templateUrl: './resena-modal.html',
})
export class ResenaModal implements OnInit {
	readonly tituloPelicula = input.required<string>();
	readonly calificacionInicial = input<number | null>(null);
	readonly comentarioInicial = input<string | null>(null);
	readonly guardando = input(false);
	readonly error = input('');
	readonly guardar = output<DatosResena>();
	readonly cancelar = output<void>();
	readonly calificacion = signal(0);
	readonly comentario = signal('');

	ngOnInit(): void {
		this.calificacion.set(this.calificacionInicial() ?? 0);
		this.comentario.set(this.comentarioInicial() ?? '');
	}

	elegirCalificacion(valor: number): void {
		this.calificacion.set(valor);
	}

	enviar(): void {
		if (this.calificacion() < 1 || this.guardando()) return;
		this.guardar.emit({ calificacion: this.calificacion(), comentario: this.comentario().trim() });
	}
}