import { Component, computed, input, output } from '@angular/core';
import { CandyCombo } from '../../../core/models/candy.interface';
import { EquivalenciaPuntos, FormatoEntrada } from '../../../core/services/puntos-config';

export interface CanjeSeleccionado {
	tipo: 'entrada' | 'combo';
	equivalencia: EquivalenciaPuntos;
}

@Component({
	selector: 'app-canjes-puntos-modal',
	styleUrl: './canjes-puntos-modal.css',
	templateUrl: './canjes-puntos-modal.html',
})
export class CanjesPuntosModal {
	// Datos del usuario y del checkout usados para mostrar y habilitar las opciones.
	readonly visible = input(false);
	readonly equivalencias = input<EquivalenciaPuntos[]>([]);
	readonly combos = input<CandyCombo[]>([]);
	readonly puntosTotales = input(0);
	// Cada saldo descuenta el canje fijo elegido en la otra categoría para evitar gastar dos veces los mismos puntos.
	readonly puntosDisponiblesEntrada = input(0);
	readonly puntosDisponiblesCombo = input(0);
	readonly formatoEntrada = input<FormatoEntrada | null>(null);
	readonly cantidadEntradas = input(0);
	// IDs de los canjes aplicados: permiten mostrar "Quitar" para la opción vigente.
	readonly entradaAplicadaId = input<string | null>(null);
	readonly comboAplicadoId = input<string | null>(null);
	// Permiten reutilizar el modal: entradas y combos en checkout de entradas, solo combos en Candy Bar.
	readonly mostrarEntradas = input(true);
	readonly mostrarCombos = input(true);
	readonly cerrar = output<void>();
	readonly seleccionarCanje = output<CanjeSeleccionado>();
	readonly quitarCanje = output<CanjeSeleccionado['tipo']>();

	// Separa las opciones que vienen de la base de datos para armar cada sección del modal.
	readonly equivalenciasEntrada = computed(() =>
		this.equivalencias().filter((equivalencia) => equivalencia.tipo === 'entrada'),
	);
	readonly equivalenciasCombo = computed(() =>
		this.equivalencias().filter((equivalencia) => equivalencia.tipo === 'combo'),
	);

	comboDe(equivalencia: EquivalenciaPuntos): CandyCombo | undefined {
		return this.combos().find((combo) => combo.id === equivalencia.combo_id);
	}

	// Una entrada requiere butaca, formato coincidente y puntos suficientes.
	// Un combo requiere puntos suficientes y que el producto siga en el catálogo.
	puedeCanjear(equivalencia: EquivalenciaPuntos): boolean {
		if (equivalencia.tipo === 'entrada') {
			return equivalencia.puntos_requeridos <= this.puntosDisponiblesEntrada() &&
				this.cantidadEntradas() > 0 &&
				equivalencia.formato_entrada === this.formatoEntrada();
		}
		return equivalencia.puntos_requeridos <= this.puntosDisponiblesCombo() && Boolean(this.comboDe(equivalencia));
	}

	seleccionado(equivalencia: EquivalenciaPuntos): boolean {
		return equivalencia.tipo === 'entrada'
			? this.entradaAplicadaId() === equivalencia.id
			: this.comboAplicadoId() === equivalencia.id;
	}
}
