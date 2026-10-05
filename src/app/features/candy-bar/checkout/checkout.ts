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

	/**
	 * Prepara el checkout al entrar a la pantalla:
	 * carga el catálogo, identifica al usuario y completa sus datos si inició sesión.
	 * Para usuarios registrados también consulta en paralelo puntos, crédito y canjes activos.
	 */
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

	/** Actualiza la cantidad de un producto del carrito mediante el servicio de Candy Bar. */
	actualizarCantidad(producto: ProductoCompra, cantidad: number): void {
		this.candyBar.actualizarCantidad(producto.id, cantidad);
	}

	/** Quita del carrito el producto identificado por su ID. */
	quitarProducto(id: string): void {
		this.candyBar.quitar(id);
	}

	/**
	 * Activa o desactiva el canje flexible de puntos por descuento.
	 * Al desactivarlo, restablece a cero la cantidad seleccionada para evitar aplicar puntos.
	 */
	alternarCanjePuntos(): void {
		const activo = !this.canjearPuntos();
		this.canjearPuntos.set(activo);
		if (!activo) this.puntosCanjeados.set(0);
	}

	/** Actualiza los puntos flexibles seleccionados, limitándolos al máximo permitido. */
	actualizarPuntosCanjeados(puntos: number): void {
		this.puntosCanjeados.set(limitarPuntosCanjeados(puntos, this.puntosMaximos()));
	}

	/**
	 * Abre el selector de canjes para un usuario registrado.
	 * Antes de mostrarlo, vuelve a consultar las equivalencias activas y el saldo de puntos;
	 * si alguna consulta falla, informa el error y mantiene cerrado el modal.
	 */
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

	/** Oculta el modal de selección de canjes. */
	cerrarCanjes(): void { this.mostrarModalCanjes.set(false); }

	/** Guarda el combo elegido y cierra el modal; ignora los canjes que no sean de tipo combo. */
	aplicarCanje(canje: CanjeSeleccionado): void {
		if (canje.tipo !== 'combo') return;
		this.canjeCombo.set(canje.equivalencia);
		this.mostrarModalCanjes.set(false);
	}

	/** Quita el combo canjeado cuando el tipo recibido corresponde a un combo. */
	quitarCanje(tipo: CanjeSeleccionado['tipo']): void {
		if (tipo === 'combo') this.canjeCombo.set(null);
	}

	/**
	 * Busca el combo asociado al canje seleccionado y lo convierte a producto de compra.
	 * Devuelve null si no hay canje o si el combo ya no está en el catálogo.
	 */
	private productoComboCanje(): ProductoCompra | null {
		const equivalencia = this.canjeCombo();
		if (!equivalencia) return null;
		const combo = this.candyBar.combos().find((item) => item.id === equivalencia.combo_id);
		return combo ? crearProductoComboCanje(combo, equivalencia) : null;
	}

	/**
	 * Revalida el canje de combo justo antes de confirmar la compra:
	 * comprueba que el usuario siga autenticado, que la equivalencia continúe activa,
	 * que sus condiciones no hayan cambiado, que alcance el saldo y que exista el combo.
	 */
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

	/**
	 * Activa o desactiva el uso de crédito como descuento.
	 * Si se desactiva, borra el monto solicitado para que no se aplique en el total.
	 */
	alternarUsoCredito(): void {
		const activo = !this.usarCredito();
		this.usarCredito.set(activo);
		if (!activo) this.creditoSolicitado.set(0);
	}

	/** Actualiza el crédito que se desea usar, limitado al máximo disponible para esta compra. */
	actualizarCreditoUsado(monto: number): void {
		this.creditoSolicitado.set(limitarCreditoUsado(monto, this.creditosMaximos()));
	}

	/**
	 * Valida los datos y confirma la compra independiente de Candy Bar.
	 * Revalida los canjes, registra la orden para usuarios identificados, procesa puntos y
	 * crédito, guarda el comprobante local, limpia el carrito y navega a la confirmación.
	 */
	async confirmar(): Promise<void> {
		const comprador = this.comprador();
		// Evita procesar una compra vacía o sin los datos requeridos del comprador.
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
			// Obtiene el usuario actual y fija los importes calculados para esta confirmación.
			const userId = this.userId() ?? (await this.auth.getUser())?.id ?? null;
			const puntosCanjeados = this.puntosCanjeadosTotal();
			const creditoUsado = this.creditosAplicados();
			const montoFinal = this.totalFinal();
			let orden: { id: string; codigo_qr_token: string } | undefined;
			if (userId) {
				// Registra la venta en el servicio para asociarla al usuario y generar sus datos QR.
				orden = await this.ordenService.registrarVentaCandy(
					userId,
					this.productosParaCompra(),
					comprador,
					this.metodoPago(),
					montoFinal,
				);
			}
			// Procesa puntos y crédito solo para compras asociadas a una cuenta.
			const puntos = userId
				? await this.perfilService.procesarPuntosCompra(userId, montoFinal, puntosCanjeados, creditoUsado)
				: null;
			// Crea el comprobante y agrega la referencia QR cuando se registró una orden.
			const compra = this.compraService.guardarCompraCandy(this.productosParaCompra(), comprador, this.metodoPago(), orden && {
				id: orden.id,
				qr: orden.codigo_qr_token,
			});
			// Completa los totales y movimientos de puntos antes de persistir la compra.
			compra.total = montoFinal;
			compra.puntosCanjeados = puntosCanjeados || undefined;
			compra.creditosUsados = creditoUsado || undefined;
			compra.puntosSumados = puntos?.sumados;
			compra.puntosTotales = puntos?.total;
			this.compraService.guardar(compra);
			// La compra ya está registrada: vacía el carrito y muestra la pantalla final.
			this.candyBar.limpiarCarrito();
			await this.router.navigate(['/candy-bar/confirmada']);
		} catch (error) {
			this.error.set(error instanceof Error ? error.message : 'No se pudo confirmar la compra.');
			this.confirmando.set(false);
		}
	}
}