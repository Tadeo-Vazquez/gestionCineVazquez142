import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../../../core/models/compra.interface';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CompraService } from '../../../core/services/compra';
import { Auth } from '../../../core/services/auth';
import { OrdenService } from '../../../core/services/orden';

@Component({
	imports: [DecimalPipe, FormsModule, RouterLink],
	selector: 'app-candy-checkout',
	styleUrl: './checkout.css',
	templateUrl: './checkout.html',
})
export class CandyCheckout {
	readonly candyBar = inject(CandyBarService);
	readonly productos = this.candyBar.carrito;
	readonly comprador = signal<DatosComprador>({ nombre: '', apellido: '', email: '', telefono: '' });
	readonly metodoPago = signal<CompraModel['metodoPago']>('tarjeta');
	readonly error = signal('');
	readonly confirmando = signal(false);
	readonly total = computed(() => this.productos().reduce((total, producto) => total + producto.precio * producto.cantidad, 0));

	private readonly compraService = inject(CompraService);
	private readonly auth = inject(Auth);
	private readonly ordenService = inject(OrdenService);
	private readonly router = inject(Router);

	actualizarComprador(campo: keyof DatosComprador, valor: string): void {
		this.comprador.update((datos) => ({ ...datos, [campo]: valor }));
	}

	actualizarCantidad(producto: ProductoCompra, cantidad: number): void {
		this.candyBar.actualizarCantidad(producto.id, cantidad);
	}

	quitarProducto(id: string): void {
		this.candyBar.quitar(id);
	}

	async confirmar(): Promise<void> {
		const comprador = this.comprador();
		if (!this.productos().length) {
			this.error.set('Agregá al menos un producto para continuar.');
			return;
		}
		if (!comprador.nombre || !comprador.apellido || !comprador.email || !comprador.telefono) {
			this.error.set('Completá todos los datos del comprador para continuar.');
			return;
		}

		this.confirmando.set(true);
		this.error.set('');
		try {
			const user = await this.auth.getUser();
			if (user) {
				await this.ordenService.registrarVentaCandy(
					user.id,
					this.productos(),
					comprador,
					this.metodoPago(),
					this.total(),
				);
			}
			this.compraService.guardarCompraCandy(this.productos(), comprador, this.metodoPago());
			this.candyBar.limpiarCarrito();
			await this.router.navigate(['/candy-bar/confirmada']);
		} catch (error) {
			this.error.set(error instanceof Error ? error.message : 'No se pudo confirmar la compra.');
			this.confirmando.set(false);
		}
	}
}