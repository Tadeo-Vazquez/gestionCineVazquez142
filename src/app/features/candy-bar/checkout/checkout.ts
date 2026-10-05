import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../../../core/models/compra.interface';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CompraService } from '../../../core/services/compra';
import { Auth } from '../../../core/services/auth';
import { OrdenService } from '../../../core/services/orden';
import { PerfilService } from '../../../core/services/perfil';
import { EquivalenciaPuntos, PuntosConfig } from '../../../core/services/puntos-config';
import { crearProductoComboCanje } from '../../../core/utils/canje-combo';
import { calcularResumenCanjePuntos, limitarCreditoUsado, limitarPuntosCanjeados } from '../../../core/utils/canje-puntos';
import { CanjeSeleccionado, CanjesPuntosModal } from '../../../shared/checkout/canjes-puntos-modal/canjes-puntos-modal';
import { autocompletarDatosComprador, DatosCompradorCheckout } from '../../../shared/checkout/datos-comprador/datos-comprador';

// Checkout de Candy Bar comprado por separado (sin entradas de cine).
// Reutiliza la misma lógica de puntos/crédito que el checkout de compras.
@Component({
	imports: [DecimalPipe, RouterLink, DatosCompradorCheckout, CanjesPuntosModal],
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
	// En Candy Bar solo se permite seleccionar equivalencias de tipo combo.
	readonly equivalenciasPuntos = signal<EquivalenciaPuntos[]>([]);
	readonly mostrarModalCanjes = signal(false);
	readonly cargandoCanjes = signal(false);
	readonly canjeCombo = signal<EquivalenciaPuntos | null>(null);
	// Los puntos flexibles se aplican como descuento monetario adicional al canje fijo del combo.
	readonly canjearPuntos = signal(false);
	readonly puntosCanjeados = signal(0);
	readonly usarCredito = signal(false);
	readonly creditoSolicitado = signal(0);
	readonly resumenPuntos = computed(() => calcularResumenCanjePuntos(
		// Se excluye primero el costo fijo del combo para no reservar los mismos puntos dos veces.
		Math.max(0, this.puntosDisponibles() - this.puntosCanjeFijo()),
		this.total(), this.puntosCanjeados(), this.canjearPuntos(), Boolean(this.userId()),
		this.saldoCredito(), this.creditoSolicitado(), this.usarCredito(),
	));
	readonly total = computed(() => this.productos().reduce((total, producto) => total + producto.precio * producto.cantidad, 0));
	// El combo canjeado forma parte de la compra aunque no esté en el carrito habitual.
	readonly productosParaCompra = computed(() => [
		...this.productos(),
		...(this.productoComboCanje() ? [this.productoComboCanje()!] : []),
	]);
	readonly puntosCanjeFijo = computed(() => this.canjeCombo()?.puntos_requeridos ?? 0);
	readonly puntosCanjeadosTotal = computed(() => this.puntosCanjeFijo() + this.puntosAplicados());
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
	private readonly puntosConfig = inject(PuntosConfig);
	private readonly router = inject(Router);

	async ngOnInit(): Promise<void> {
		try {
			await this.candyBar.cargarCatalogo();
			if (this.candyBar.error()) throw new Error(this.candyBar.error());
			const usuario = await this.auth.getUser();
			const userId = usuario?.id ?? null;
			this.userId.set(userId);
			if (usuario) this.comprador.update((actual) => autocompletarDatosComprador(actual, usuario));
			if (userId) {
				const [puntos, credito, equivalencias] = await Promise.all([
					this.perfilService.obtenerPuntos(userId),
					this.perfilService.obtenerSaldoCredito(userId),
					this.puntosConfig.listarActivas(),
				]);
				this.puntosDisponibles.set(puntos);
				this.saldoCredito.set(credito);
				this.equivalenciasPuntos.set(equivalencias);
			}
		} catch (error) {
			this.error.set(error instanceof Error ? error.message : 'No se pudieron cargar los datos de tu compra.');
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

	async abrirCanjes(): Promise<void> {
		const userId = this.userId();
		if (!userId) {
			this.error.set('Iniciá sesión para consultar los canjes disponibles.');
			return;
		}

		this.error.set('');
		this.cargandoCanjes.set(true);
		try {
			// Refresca las equivalencias y el saldo antes de mostrar las opciones.
			const [equivalencias, puntos] = await Promise.all([
				this.puntosConfig.listarActivas(),
				this.perfilService.obtenerPuntos(userId),
			]);
			this.equivalenciasPuntos.set(equivalencias);
			this.puntosDisponibles.set(puntos);
			this.mostrarModalCanjes.set(true);
		} catch (error) {
			this.error.set(error instanceof Error
				? `No se pudieron actualizar los canjes disponibles: ${error.message}`
				: 'No se pudieron actualizar los canjes disponibles.');
		} finally {
			this.cargandoCanjes.set(false);
		}
	}

	cerrarCanjes(): void { this.mostrarModalCanjes.set(false); }

	aplicarCanje(canje: CanjeSeleccionado): void {
		if (canje.tipo !== 'combo') return;
		this.canjeCombo.set(canje.equivalencia);
		this.mostrarModalCanjes.set(false);
	}

	quitarCanje(tipo: CanjeSeleccionado['tipo']): void {
		if (tipo === 'combo') this.canjeCombo.set(null);
	}

	private productoComboCanje(): ProductoCompra | null {
		const equivalencia = this.canjeCombo();
		if (!equivalencia) return null;
		const combo = this.candyBar.combos().find((item) => item.id === equivalencia.combo_id);
		return combo ? crearProductoComboCanje(combo, equivalencia) : null;
	}

	private async validarCanjeCombo(): Promise<void> {
		const canje = this.canjeCombo();
		if (!canje) return;
		const userId = this.userId();
		if (!userId) throw new Error('Iniciá sesión para canjear puntos.');
		// Comprueba nuevamente que el combo siga activo y que el saldo alcance al confirmar.
		const [activos, saldo] = await Promise.all([
			this.puntosConfig.listarActivas(),
			this.perfilService.obtenerPuntos(userId),
		]);
		const vigente = activos.find((equivalencia) => equivalencia.id === canje.id);
		if (
			!vigente ||
			vigente.tipo !== 'combo' ||
			vigente.combo_id !== canje.combo_id ||
			vigente.puntos_requeridos !== canje.puntos_requeridos
		) {
			throw new Error('El canje seleccionado cambió o dejó de estar disponible. Revisá los canjes antes de confirmar.');
		}
		if (canje.puntos_requeridos + this.puntosAplicados() > saldo) {
			throw new Error('No tenés puntos suficientes para todos los canjes seleccionados.');
		}
		if (!this.productoComboCanje()) throw new Error('El combo seleccionado ya no está disponible.');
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
		if (!this.productosParaCompra().length) {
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
			await this.validarCanjeCombo();
			const userId = this.userId() ?? (await this.auth.getUser())?.id ?? null;
			const puntosCanjeados = this.puntosCanjeadosTotal();
			const creditoUsado = this.creditosAplicados();
			const montoFinal = this.totalFinal();
			let orden: { id: string; codigo_qr_token: string } | undefined;
			if (userId) {
				orden = await this.ordenService.registrarVentaCandy(
					userId,
					this.productosParaCompra(),
					comprador,
					this.metodoPago(),
					montoFinal,
				);
			}
			const puntos = userId
				? await this.perfilService.procesarPuntosCompra(userId, montoFinal, puntosCanjeados, creditoUsado)
				: null;
			const compra = this.compraService.guardarCompraCandy(this.productosParaCompra(), comprador, this.metodoPago(), orden && {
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