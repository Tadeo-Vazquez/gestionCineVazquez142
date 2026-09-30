import { Component, input, output } from '@angular/core';
import { User } from '@supabase/supabase-js';
import { Compra, DatosComprador } from '../../../core/models/compra.interface';

export function autocompletarDatosComprador(actuales: DatosComprador, usuario: User): DatosComprador {
	const metadata = usuario.user_metadata as Record<string, unknown>;
	const perfilMeta = metadata['perfil'];
	const perfil = perfilMeta && typeof perfilMeta === 'object'
		? perfilMeta as Record<string, unknown>
		: metadata;

	return {
		...actuales,
		nombre: actuales.nombre || String(perfil['nombre'] ?? ''),
		apellido: actuales.apellido || String(perfil['apellido'] ?? ''),
		email: actuales.email || usuario.email || '',
	};
}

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