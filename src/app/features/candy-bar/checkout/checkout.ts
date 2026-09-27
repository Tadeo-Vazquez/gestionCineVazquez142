import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../../../core/models/compra.interface';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CompraService } from '../../../core/services/compra';
import { Auth } from '../../../core/services/auth';
import { OrdenService } from '../../../core/services/orden';
import { PerfilService } from '../../../core/services/perfil';

@Component({
	imports: [DecimalPipe, FormsModule, RouterLink],
	selector: 'app-candy-checkout',
	styleUrl: './checkout.css',
	templateUrl: './checkout.html',
})
export class CandyCheckout implements OnInit {
	readonly candyBar = inject(CandyBarService);
	readonly productos = this.candyBar.carrito;
	readonly comprador = signal<DatosComprador>({ nombre: '', apellido: '', email: '', telefono: '' });
	readonly metodoPago = signal<CompraModel['metodoPago']>('tarjeta');
	readonly error = signal('');
	readonly confirmando = signal(false);
	readonly userId = signal<string | null>(null);
	readonly puntosDisponibles = signal(0);
	readonly canjearPuntos = signal(false);
	readonly puntosCanjeados = signal(0);
	readonly total = computed(() => this.productos().reduce((total, producto) => total + producto.precio * producto.cantidad, 0));
	readonly puntosMaximos = computed(() => Math.min(this.puntosDisponibles(), Math.floor(this.total() * 5)));
	readonly puntosAplicados = computed(() => this.canjearPuntos() ? Math.min(this.puntosCanjeados(), this.puntosMaximos()) : 0);
	readonly descuentoPorPuntos = computed(() => this.puntosAplicados() / 5);
	readonly totalFinal = computed(() => Math.max(0, this.total() - this.descuentoPorPuntos()));
	readonly puntosASumar = computed(() => this.userId() ? Math.floor(this.totalFinal()) : 0);

	private readonly compraService = inject(CompraService);
	private readonly auth = inject(Auth);
	private readonly ordenService = inject(OrdenService);
	private readonly perfilService = inject(PerfilService);
	private readonly router = inject(Router);

	async ngOnInit(): Promise<void> {
		const userId = (await this.auth.getUser())?.id ?? null;
		this.userId.set(userId);
		if (userId) this.puntosDisponibles.set(await this.perfilService.obtenerPuntos(userId));
	}

	actualizarComprador(campo: keyof DatosComprador, valor: string): void {
		this.comprador.update((datos) => ({ ...datos, [campo]: valor }));
	}

	actualizarCantidad(producto: ProductoCompra, cantidad: number): void {
		this.candyBar.actualizarCantidad(producto.id, cantidad);
	}

	quitarProducto(id: string): void {
		this.candyBar.quitar(id);
	}

	alternarCanjePuntos(): void {
		const activo = !this.canjearPuntos();
		this.canjearPuntos.set(activo);
		if (!activo) this.puntosCanjeados.set(0);
	}

	actualizarPuntosCanjeados(puntos: number): void {
		const puntosValidos = Math.max(0, Math.min(Math.floor(puntos), this.puntosMaximos()));
		this.puntosCanjeados.set(Math.floor(puntosValidos / 5) * 5);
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
			const userId = this.userId() ?? (await this.auth.getUser())?.id ?? null;
			const puntosCanjeados = this.puntosAplicados();
			const montoFinal = this.totalFinal();
			if (userId) {
				await this.ordenService.registrarVentaCandy(
					userId,
					this.productos(),
					comprador,
					this.metodoPago(),
					montoFinal,
				);
			}
			const puntos = userId
				? await this.perfilService.procesarPuntosCompra(userId, montoFinal, puntosCanjeados)
				: null;
			const compra = this.compraService.guardarCompraCandy(this.productos(), comprador, this.metodoPago());
			compra.total = montoFinal;
			compra.puntosCanjeados = puntosCanjeados || undefined;
			compra.puntosSumados = puntos?.sumados;
			compra.puntosTotales = puntos?.total;
			this.compraService.guardar(compra);
			this.candyBar.limpiarCarrito();
			await this.router.navigate(['/candy-bar/confirmada']);
		} catch (error) {
			this.error.set(error instanceof Error ? error.message : 'No se pudo confirmar la compra.');
			this.confirmando.set(false);
		}
	}
}