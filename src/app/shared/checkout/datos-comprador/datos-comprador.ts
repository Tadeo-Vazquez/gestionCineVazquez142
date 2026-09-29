import { Component, input, output } from '@angular/core';
import { Compra, DatosComprador } from '../../../core/models/compra.interface';

@Component({
	selector: 'app-checkout-datos-comprador',
	styleUrl: './datos-comprador.css',
	templateUrl: './datos-comprador.html',
})
export class DatosCompradorCheckout {
	readonly comprador = input.required<DatosComprador>();
	readonly metodoPago = input.required<Compra['metodoPago']>();
	readonly compradorChange = output<DatosComprador>();
	readonly metodoPagoChange = output<Compra['metodoPago']>();

	actualizarComprador(campo: keyof DatosComprador, valor: string): void {
		this.compradorChange.emit({ ...this.comprador(), [campo]: valor });
	}
}