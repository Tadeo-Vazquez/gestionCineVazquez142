import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Butaca } from '../../../core/models/butaca.interface';
import { CandyCombo, CandyProducto } from '../../../core/models/candy.interface';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../../../core/models/compra.interface';
import { Funcion as FuncionModel } from '../../../core/models/funcion.interface';
import { calcularPrecioButaca, esButacaVip, formatearNombreButaca } from '../../../core/utils/butaca';
import { calcularResumenCanjePuntos, limitarCreditoUsado, limitarPuntosCanjeados } from '../../../core/utils/canje-puntos';
import { Auth } from '../../../core/services/auth';
import { ButacaService } from '../../../core/services/butaca';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CompraService } from '../../../core/services/compra';
import { Funcion } from '../../../core/services/funcion';
import { OrdenService } from '../../../core/services/orden';
import { PeliculaService } from '../../../core/services/pelicula';
import { PerfilService } from '../../../core/services/perfil';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { autocompletarDatosComprador, DatosCompradorCheckout } from '../../../shared/checkout/datos-comprador/datos-comprador';

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialog, ConfirmModal, DatosCompradorCheckout],
  selector: 'app-checkout',
  styleUrl: './checkout.css',
  templateUrl: './checkout.html',
})
export class Checkout implements OnInit {
  private readonly candyBar = inject(CandyBarService);
  readonly funcion = signal<FuncionModel | null>(null);
  readonly peliculaTitulo = signal('');
  readonly peliculaId = signal('');
  readonly restriccionEdad = signal('ATP');
  readonly mostrarAvisoEdad = signal(false);
  readonly butacas = signal<Butaca[]>([]);
  readonly productos = this.candyBar.carrito;
  readonly catalogoProductos = this.candyBar.productos;
  readonly catalogoCombos = this.candyBar.combos;
  readonly comprador = signal<DatosComprador>({ nombre: '', apellido: '', email: '', telefono: '' });
  readonly metodoPago = signal<'tarjeta' | 'transferencia'>('tarjeta');
  readonly cargando = signal(true);
  readonly confirmando = signal(false);
  readonly error = signal('');
  readonly ordenId = signal('');
  readonly qrToken = signal('');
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
  readonly totalEntradas = computed(() => this.butacas().reduce((total, butaca) => total + this.precioDe(butaca), 0));
  readonly totalCandy = computed(() => this.productos().reduce((total, producto) => total + producto.precio * producto.cantidad, 0));
  readonly total = computed(() => this.totalEntradas() + this.totalCandy());
  readonly puntosMaximos = computed(() => this.resumenPuntos().puntosMaximos);
  readonly puntosAplicados = computed(() => this.resumenPuntos().puntosAplicados);
  readonly creditosMaximos = computed(() => this.resumenPuntos().creditosMaximos);
  readonly creditosAplicados = computed(() => this.resumenPuntos().creditosAplicados);
  readonly descuentoPorCredito = computed(() => this.creditosAplicados());
  readonly descuentoPorPuntos = computed(() => this.resumenPuntos().descuento);
  readonly totalFinal = computed(() => this.resumenPuntos().totalFinal);
  readonly puntosASumar = computed(() => this.resumenPuntos().puntosASumar);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly funcionService = inject(Funcion);
  private readonly butacaService = inject(ButacaService);
  private readonly peliculaService = inject(PeliculaService);
  private readonly compraService = inject(CompraService);
  private readonly ordenService = inject(OrdenService);
  private readonly auth = inject(Auth);
  private readonly perfilService = inject(PerfilService);

  async ngOnInit(): Promise<void> {
    // Checkout reconstruye el contexto usando los parámetros de navegación:
    // película, función y los ids de las butacas bloqueadas previamente.
    void this.candyBar.cargarCatalogo();
    this.peliculaId.set(this.route.snapshot.paramMap.get('id') ?? '');
    const funcionId = this.route.snapshot.queryParamMap.get('funcionId') ?? '';
    const ids = (this.route.snapshot.queryParamMap.get('butacas') ?? '').split(',').filter(Boolean).map(Number);
    if (!funcionId || !ids.length) {
      this.error.set('La selección de la función o las butacas no es válida.');
      this.cargando.set(false);
      return;
    }

    try {
      const funcion = await this.funcionService.obtenerPorId(funcionId);
      if (funcion.sala_id === null) throw new Error('La función no tiene sala.');
      const [butacas, pelicula] = await Promise.all([
        this.butacaService.listarPorSala(funcion.sala_id),
        this.peliculaService.obtenerPorId(funcion.pelicula_id),
      ]);
      this.funcion.set(funcion);
      this.butacas.set(butacas.filter((butaca) => ids.includes(butaca.id)));
      this.peliculaTitulo.set(pelicula.titulo);
      this.restriccionEdad.set(pelicula.restriccion_edad);
      const userId = this.auth.currentUser()?.id ?? (await this.auth.getUser())?.id ?? null;
      this.userId.set(userId);
      const usuario = this.auth.currentUser() ?? (userId ? await this.auth.getUser() : null);
      if (usuario) this.comprador.update((actual) => autocompletarDatosComprador(actual, usuario));
      if (userId) {
        const [puntos, credito] = await Promise.all([
          this.perfilService.obtenerPuntos(userId),
          this.perfilService.obtenerSaldoCredito(userId),
        ]);
        this.puntosDisponibles.set(puntos);
        this.saldoCredito.set(credito);
      }
      // La orden pendiente se crea antes del pago para disponer de un id y QR
      // estables durante todo el proceso de confirmación.
      const orden = await this.ordenService.obtenerOCrearPendiente(funcion.id, this.totalEntradas(), userId);
      this.ordenId.set(orden.id);
      this.qrToken.set(orden.codigo_qr_token);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No pudimos cargar el resumen de tu compra.');
    } finally {
      this.cargando.set(false);
    }
  }

  actualizarCantidad(producto: ProductoCompra, cantidad: number): void {
    this.candyBar.actualizarCantidad(producto.id, cantidad);
  }

  agregarProducto(producto: CandyProducto): void {
    this.candyBar.agregarProducto(producto);
  }

  agregarCombo(combo: CandyCombo): void {
    this.candyBar.agregarCombo(combo);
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

  precioDe(butaca: Butaca): number {
    return calcularPrecioButaca(this.funcion()?.precio_base ?? 0, butaca);
  }

  etiquetaButaca(butaca: Butaca): string {
    const nombre = `${butaca.fila}${butaca.numero_asiento}`;
    return formatearNombreButaca(nombre, esButacaVip(butaca));
  }

  async confirmar(): Promise<void> {
    if (!this.validarCompra()) return;

    const restriccion = this.restriccionEdad().trim();
    if (restriccion && restriccion.toUpperCase() !== 'ATP') {
      this.mostrarAvisoEdad.set(true);
      return;
    }

    await this.procesarCompra();
  }

  async confirmarConAvisoEdad(): Promise<void> {
    this.mostrarAvisoEdad.set(false);
    await this.procesarCompra();
  }

  private validarCompra(): boolean {
    const funcion = this.funcion();
    const comprador = this.comprador();
    if (!funcion || !this.ordenId() || !this.butacas().length || !comprador.nombre || !comprador.apellido || !comprador.email || !comprador.telefono) {
      this.error.set('Completá todos los datos del comprador para continuar.');
      return false;
    }
    return true;
  }

  private async procesarCompra(): Promise<void> {
    if (!this.validarCompra()) return;
    const funcion = this.funcion()!;
    const comprador = this.comprador();
    this.confirmando.set(true);
    this.error.set('');
    try {
      const puntosCanjeados = this.puntosAplicados();
      const creditoUsado = this.creditosAplicados();
      const montoFinal = this.totalFinal();
      // El orden es importante: primero se validan los bloqueos en la RPC,
      // luego se confirma la orden y finalmente se registra la venta completa.
      await this.butacaService.confirmarCompra(funcion.id, this.butacas().map((butaca) => butaca.id));
      await this.ordenService.confirmar(this.ordenId(), montoFinal);
      const productos = this.productos().filter((producto) => producto.cantidad > 0);
      await this.ordenService.registrarVenta({
        ordenId: this.ordenId(),
        userId: this.userId(),
        funcionId: funcion.id,
        peliculaId: funcion.pelicula_id,
        entradasVendidas: this.butacas().length,
        butacas: this.butacas().map((butaca) => `${butaca.fila}${butaca.numero_asiento}`),
        productos,
        comprador,
        metodoPago: this.metodoPago(),
        montoEntradas: this.totalEntradas(),
        montoCandy: this.totalCandy(),
        montoTotal: montoFinal,
      });
      const puntos = this.userId()
        ? await this.perfilService.procesarPuntosCompra(this.userId()!, montoFinal, puntosCanjeados, creditoUsado)
        : null;
      const compra: CompraModel = {
        id: this.ordenId(),
        qr: this.qrToken(),
        funcion,
        peliculaTitulo: this.peliculaTitulo(),
        butacas: this.butacas().map((butaca) => `${butaca.fila}${butaca.numero_asiento}`),
        butacasVip: this.butacas().filter(esButacaVip).map((butaca) => `${butaca.fila}${butaca.numero_asiento}`),
        productos,
        comprador,
        metodoPago: this.metodoPago(),
        total: montoFinal,
        puntosCanjeados: puntosCanjeados || undefined,
        creditosUsados: creditoUsado || undefined,
        puntosSumados: puntos?.sumados,
        puntosTotales: puntos?.total,
        fechaCompra: new Date().toISOString(),
      };
      this.compraService.guardar(compra);
      this.candyBar.limpiarCarrito();
      await this.router.navigate(['/compras', this.peliculaId(), 'confirmada']);
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'Error desconocido al confirmar la compra.';
      console.error('Error al confirmar la compra:', error);
      this.error.set(mensaje);
      this.confirmando.set(false);
    }
  }
}
