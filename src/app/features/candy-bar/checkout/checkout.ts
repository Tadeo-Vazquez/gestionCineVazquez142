import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../../../core/models/compra.interface';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CompraService } from '../../../core/services/compra';
import { Auth } from '../../../core/services/auth';
import { OrdenService } from '../../../core/services/orden';
import { PerfilService } from '../../../core/services/perfil';
import { calcularResumenCanjePuntos, limitarCreditoUsado, limitarPuntosCanjeados } from '../../../core/utils/canje-puntos';
import { autocompletarDatosComprador, DatosCompradorCheckout } from '../../../shared/checkout/datos-comprador/datos-comprador';

// Checkout de Candy Bar comprado por separado (sin entradas de cine).
// Reutiliza la misma lógica de puntos/crédito que el checkout de compras.
@Component({
	imports: [DecimalPipe, RouterLink, DatosCompradorCheckout],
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
	readonly saldoCredito = signal(0);
	readonly canjearPuntos = signal(false);
	readonly puntosCanjeados = signal(0);
	readonly usarCredito = signal(false);
	readonly creditoSolicitado = signal(0);
	readonly resumenPuntos = computed(() => calcularResumenCanjePuntos(
		this.puntosDisponibles(), this.total(), this.puntosCanjeados(), this.canjearPuntos(), Boolean(this.userId()),
		this.saldoCredito(), this.creditoSolicitado(), this.usarCredito(),
	));
	readonly total = computed(() => this.productos().reduce((total, producto) => total + producto.precio * producto.cantidad, 0));
	readonly puntosMaximos = computed(() => this.resumenPuntos().puntosMaximos);
	readonly puntosAplicados = computed(() => this.resumenPuntos().puntosAplicados);
	readonly creditosMaximos = computed(() => this.resumenPuntos().creditosMaximos);
	readonly creditosAplicados = computed(() => this.resumenPuntos().creditosAplicados);
	readonly descuentoPorCredito = computed(() => this.creditosAplicados());
	readonly descuentoPorPuntos = computed(() => this.resumenPuntos().descuento);
	readonly totalFinal = computed(() => this.resumenPuntos().totalFinal);
	readonly puntosASumar = computed(() => this.resumenPuntos().puntosASumar);

	private readonly compraService = inject(CompraService);
	private readonly auth = inject(Auth);
	private readonly ordenService = inject(OrdenService);
	private readonly perfilService = inject(PerfilService);
	private readonly router = inject(Router);

	async ngOnInit(): Promise<void> {
		const usuario = await this.auth.getUser();
		const userId = usuario?.id ?? null;
		this.userId.set(userId);
		if (usuario) this.comprador.update((actual) => autocompletarDatosComprador(actual, usuario));
		if (userId) {
			const [puntos, credito] = await Promise.all([
				this.perfilService.obtenerPuntos(userId),
				this.perfilService.obtenerSaldoCredito(userId),
			]);
			this.puntosDisponibles.set(puntos);
			this.saldoCredito.set(credito);
		}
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
		this.puntosCanjeados.set(limitarPuntosCanjeados(puntos, this.puntosMaximos()));
	}

	alternarUsoCredito(): void {
		const activo = !this.usarCredito();
		this.usarCredito.set(activo);
		if (!activo) this.creditoSolicitado.set(0);
	}

	actualizarCreditoUsado(monto: number): void {
		this.creditoSolicitado.set(limitarCreditoUsado(monto, this.creditosMaximos()));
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
			const creditoUsado = this.creditosAplicados();
			const montoFinal = this.totalFinal();
			let orden: { id: string; codigo_qr_token: string } | undefined;
			if (userId) {
				orden = await this.ordenService.registrarVentaCandy(
					userId,
					this.productos(),
					comprador,
					this.metodoPago(),
					montoFinal,
				);
			}
			const puntos = userId
				? await this.perfilService.procesarPuntosCompra(userId, montoFinal, puntosCanjeados, creditoUsado)
				: null;
			const compra = this.compraService.guardarCompraCandy(this.productos(), comprador, this.metodoPago(), orden && {
				id: orden.id,
				qr: orden.codigo_qr_token,
			});
			compra.total = montoFinal;
			compra.puntosCanjeados = puntosCanjeados || undefined;
			compra.creditosUsados = creditoUsado || undefined;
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