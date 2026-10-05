import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Butaca } from '../../../core/models/butaca.interface';
import { CandyCombo, CandyProducto } from '../../../core/models/candy.interface';
import { Compra as CompraModel, DatosComprador, ProductoCompra } from '../../../core/models/compra.interface';
import { Cupon as CuponModel } from '../../../core/models/cupon.interface';
import { Funcion as FuncionModel } from '../../../core/models/funcion.interface';
import { Pelicula as PeliculaModel } from '../../../core/models/pelicula.interface';
import { calcularPrecioButaca, esButacaVip, formatearNombreButaca } from '../../../core/utils/butaca';
import { crearProductoComboCanje } from '../../../core/utils/canje-combo';
import { calcularResumenCanjePuntos, limitarCreditoUsado, limitarPuntosCanjeados } from '../../../core/utils/canje-puntos';
import { esPreventaVigente, obtenerPrecioBaseEntrada } from '../../../core/utils/precio-entrada';
import { Auth } from '../../../core/services/auth';
import { ButacaService } from '../../../core/services/butaca';
import { CandyBarService } from '../../../core/services/candy-bar';
import { CompraService } from '../../../core/services/compra';
import { CuponService } from '../../../core/services/cupon';
import { Funcion } from '../../../core/services/funcion';
import { OrdenService } from '../../../core/services/orden';
import { PeliculaService } from '../../../core/services/pelicula';
import { PerfilService } from '../../../core/services/perfil';
import { EquivalenciaPuntos, PuntosConfig } from '../../../core/services/puntos-config';
import { ConfirmDialog } from '../../../shared/modals/confirm-dialog/confirm-dialog';
import { ConfirmModal } from '../../../shared/modals/confirm-modal/confirm-modal';
import { autocompletarDatosComprador, DatosCompradorCheckout } from '../../../shared/checkout/datos-comprador/datos-comprador';
import { CanjeSeleccionado, CanjesPuntosModal } from '../../../shared/checkout/canjes-puntos-modal/canjes-puntos-modal';

// Pantalla final de la compra de entradas: junta función + butacas + candy bar,
// aplica cupón, puntos y crédito, y al confirmar reserva las butacas y registra la venta.
@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, ConfirmDialog, ConfirmModal, DatosCompradorCheckout, CanjesPuntosModal],
  selector: 'app-checkout',
  styleUrl: './checkout.css',
  templateUrl: './checkout.html',
})
export class Checkout implements OnInit {
  private readonly candyBar = inject(CandyBarService);
  readonly funcion = signal<FuncionModel | null>(null);
  readonly pelicula = signal<PeliculaModel | null>(null);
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
  // Opciones de canje activas recibidas de Supabase y selección actual del cliente.
  readonly equivalenciasPuntos = signal<EquivalenciaPuntos[]>([]);
  readonly mostrarModalCanjes = signal(false);
  readonly cargandoCanjes = signal(false);
  readonly canjeEntrada = signal<EquivalenciaPuntos | null>(null);
  readonly canjeCombo = signal<EquivalenciaPuntos | null>(null);
  // Canje flexible: el usuario elige cuántos puntos usar como descuento monetario.
  readonly canjearPuntos = signal(false);
  readonly puntosCanjeados = signal(0);
  readonly usarCredito = signal(false);
  readonly creditoSolicitado = signal(0);
  readonly codigoCupon = signal('');
  readonly cuponAplicado = signal<CuponModel | null>(null);
  readonly mensajeCupon = signal('');
  readonly validandoCupon = signal(false);
  // Descuento del cupón: un porcentaje sobre el total de entradas + candy (sin puntos ni crédito).
  readonly descuentoPorCupon = computed(() => {
    const cupon = this.cuponAplicado();
    return cupon ? Math.round(this.total() * cupon.descuento_porcentaje) / 100 : 0;
  });
  readonly totalConCupon = computed(() => Math.max(0, this.total() - this.descuentoPorCupon()));
  // El cupón se aplica primero; puntos y crédito se calculan sobre lo que queda después del cupón.
  readonly resumenPuntos = computed(() => calcularResumenCanjePuntos(
    Math.max(0, this.puntosDisponibles() - this.puntosCanjeFijo()),
    this.totalConCupon(), this.puntosCanjeados(), this.canjearPuntos(), Boolean(this.userId()),
    this.saldoCredito(), this.creditoSolicitado(), this.usarCredito(),
  ));
  readonly totalEntradasSinCanje = computed(() => this.butacas().reduce((total, butaca) => total + this.precioDe(butaca), 0));
  readonly descuentoCanjeEntrada = computed(() => this.canjeEntrada()
    ? obtenerPrecioBaseEntrada(this.funcion()?.precio_base ?? 0, this.pelicula())
    : 0);
  // El canje fijo de entrada cubre una tarifa base; cualquier recargo de butaca VIP permanece en el total.
  readonly totalEntradas = computed(() => Math.max(0, this.totalEntradasSinCanje() - this.descuentoCanjeEntrada()));
  readonly totalCandy = computed(() => this.productos().reduce((total, producto) => total + producto.precio * producto.cantidad, 0));
  readonly total = computed(() => this.totalEntradas() + this.totalCandy());
  // Los puntos de entrada y combo son compromisos fijos; se reservan antes del canje flexible.
  readonly puntosCanjeFijo = computed(() =>
    (this.canjeEntrada()?.puntos_requeridos ?? 0) + (this.canjeCombo()?.puntos_requeridos ?? 0),
  );
  readonly puntosCanjeadosTotal = computed(() => this.puntosCanjeFijo() + this.puntosAplicados());
  // El combo canjeado se agrega al pedido como producto de precio cero.
  readonly productosParaCompra = computed<ProductoCompra[]>(() => [
    ...this.productos(),
    ...(this.productoComboCanje() ? [this.productoComboCanje()!] : []),
  ]);
  // Estos computed solo "desenvuelven" el resumen de puntos/crédito para usarlos directo en el HTML.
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
  private readonly cuponService = inject(CuponService);
  private readonly ordenService = inject(OrdenService);
  private readonly auth = inject(Auth);
  private readonly perfilService = inject(PerfilService);
  private readonly puntosConfig = inject(PuntosConfig);

  async ngOnInit(): Promise<void> {
    // Checkout reconstruye el contexto usando los parámetros de navegación:
    // película, función y los ids de las butacas bloqueadas previamente.
    this.peliculaId.set(this.route.snapshot.paramMap.get('id') ?? '');
    const funcionId = this.route.snapshot.queryParamMap.get('funcionId') ?? '';
    const ids = (this.route.snapshot.queryParamMap.get('butacas') ?? '').split(',').filter(Boolean).map(Number);
    if (!funcionId || !ids.length) {
      this.error.set('La selección de la función o las butacas no es válida.');
      this.cargando.set(false);
      return;
    }

    try {
      await this.candyBar.cargarCatalogo();
      if (this.candyBar.error()) throw new Error(this.candyBar.error());
      const funcion = await this.funcionService.obtenerPorId(funcionId);
      if (funcion.sala_id === null) throw new Error('La función no tiene sala.');
      const [butacas, pelicula] = await Promise.all([
        this.butacaService.listarPorSala(funcion.sala_id),
        this.peliculaService.obtenerPorId(funcion.pelicula_id),
      ]);
      this.funcion.set(funcion);
      this.butacas.set(butacas.filter((butaca) => ids.includes(butaca.id)));
      this.pelicula.set(pelicula);
      this.peliculaTitulo.set(pelicula.titulo);
      this.restriccionEdad.set(pelicula.restriccion_edad);
      const userId = this.auth.currentUser()?.id ?? (await this.auth.getUser())?.id ?? null;
      this.userId.set(userId);
      const usuario = this.auth.currentUser() ?? (userId ? await this.auth.getUser() : null);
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

  async abrirCanjes(): Promise<void> {
    const userId = this.userId();
    if (!userId) {
      this.error.set('Iniciá sesión para consultar los canjes disponibles.');
      return;
    }

    this.error.set('');
    this.cargandoCanjes.set(true);
    try {
      // Actualiza catálogo de canjes y saldo al abrir el modal para no mostrar datos antiguos.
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
    if (canje.tipo === 'entrada') this.canjeEntrada.set(canje.equivalencia);
    else this.canjeCombo.set(canje.equivalencia);
    this.mostrarModalCanjes.set(false);
  }

  quitarCanje(tipo: CanjeSeleccionado['tipo']): void {
    if (tipo === 'entrada') this.canjeEntrada.set(null);
    else this.canjeCombo.set(null);
  }

  puntosDisponiblesParaCanje(tipo: CanjeSeleccionado['tipo']): number {
    // Al evaluar una categoría, reserva los puntos del canje ya elegido en la otra.
    const puntosDeOtroCanje = tipo === 'entrada'
      ? this.canjeCombo()?.puntos_requeridos ?? 0
      : this.canjeEntrada()?.puntos_requeridos ?? 0;
    return Math.max(0, this.puntosDisponibles() - puntosDeOtroCanje);
  }

  private productoComboCanje(): ProductoCompra | null {
    const equivalencia = this.canjeCombo();
    if (!equivalencia) return null;
    const combo = this.catalogoCombos().find((item) => item.id === equivalencia.combo_id);
    if (!combo) return null;
    return crearProductoComboCanje(combo, equivalencia);
  }

  private async validarCanjesPuntos(): Promise<void> {
    const seleccionados = [this.canjeEntrada(), this.canjeCombo()].filter(
      (canje): canje is EquivalenciaPuntos => canje !== null,
    );
    if (!seleccionados.length) return;

    // No confiar solo en la lista cargada al abrir el modal: vuelve a comprobar
    // que cada equivalencia siga activa y conserve sus condiciones antes de cobrar.
    const activos = await this.puntosConfig.listarActivas();
    for (const seleccionado of seleccionados) {
      const vigente = activos.find((equivalencia) => equivalencia.id === seleccionado.id);
      if (
        !vigente ||
        vigente.tipo !== seleccionado.tipo ||
        vigente.puntos_requeridos !== seleccionado.puntos_requeridos ||
        vigente.combo_id !== seleccionado.combo_id ||
        vigente.formato_entrada !== seleccionado.formato_entrada
      ) {
        throw new Error('Uno de los canjes cambió o dejó de estar disponible. Revisá los canjes antes de confirmar.');
      }
    }
    const userId = this.userId();
    if (!userId) throw new Error('Iniciá sesión para canjear puntos.');
    const saldoActual = await this.perfilService.obtenerPuntos(userId);
    // El saldo pudo cambiar desde que se abrió el checkout; incluye canjes fijos y flexibles.
    if (this.puntosCanjeFijo() + this.puntosAplicados() > saldoActual) {
      throw new Error('No tenés puntos suficientes para todos los canjes seleccionados.');
    }
    if (this.canjeEntrada() && (
      this.canjeEntrada()?.formato_entrada !== this.funcion()?.formato || !this.butacas().length
    )) {
      throw new Error('El canje de entrada no corresponde al formato de esta función o no hay butacas seleccionadas.');
    }
    if (this.canjeCombo() && !this.productoComboCanje()) {
      throw new Error('El combo seleccionado ya no está disponible.');
    }
  }

  alternarUsoCredito(): void {
    const activo = !this.usarCredito();
    this.usarCredito.set(activo);
    if (!activo) this.creditoSolicitado.set(0);
  }

  actualizarCreditoUsado(monto: number): void {
    this.creditoSolicitado.set(limitarCreditoUsado(monto, this.creditosMaximos()));
  }

  // Valida el cupón ingresado (existencia, vigencia, edad, límite de usos) y si es
  // válido lo deja aplicado; el descuento real recién se calcula en descuentoPorCupon().
  async canjearCupon(): Promise<void> {
    const usuarioId = this.userId();
    const codigo = this.codigoCupon().trim().toUpperCase();
    if (!usuarioId) return;
    if (!codigo) {
      this.mensajeCupon.set('Ingresá el código del cupón.');
      return;
    }

    this.validandoCupon.set(true);
    this.mensajeCupon.set('');
    try {
      const cupon = await this.cuponService.obtenerPorCodigo(codigo);
      if (!cupon) throw new Error('El código ingresado no existe.');
      await this.validarCupon(cupon, usuarioId);
      this.cuponAplicado.set(cupon);
      this.mensajeCupon.set(`Cupón aplicado: ${cupon.descuento_porcentaje}% de descuento.`);
    } catch (error) {
      this.cuponAplicado.set(null);
      this.mensajeCupon.set(error instanceof Error ? error.message : 'No se pudo validar el cupón.');
    } finally {
      this.validandoCupon.set(false);
    }
  }

  quitarCupon(): void {
    this.cuponAplicado.set(null);
    this.mensajeCupon.set('');
  }

  precioDe(butaca: Butaca): number {
    const precioBase = obtenerPrecioBaseEntrada(this.funcion()?.precio_base ?? 0, this.pelicula());
    return calcularPrecioButaca(precioBase, butaca);
  }

  esPreventa(): boolean {
    return esPreventaVigente(this.pelicula());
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

  // Paso final de la compra: confirma butacas -> confirma la orden -> registra la
  // venta -> registra el cupón (si hubo) -> acredita/descuenta puntos y crédito.
  // Estas llamadas son secuenciales, pero no forman una única transacción de base de datos.
  private async procesarCompra(): Promise<void> {
    if (!this.validarCompra()) return;
    const funcion = this.funcion()!;
    const comprador = this.comprador();
    this.confirmando.set(true);
    this.error.set('');
    try {
      await this.validarCanjesPuntos();
      const cupon = this.cuponAplicado();
      const usuarioId = this.userId();
      if (cupon && usuarioId) await this.validarCupon(cupon, usuarioId);
      const puntosCanjeados = this.puntosCanjeadosTotal();
      const creditoUsado = this.creditosAplicados();
      const montoFinal = this.totalFinal();
      // El orden es importante: primero se validan los bloqueos en la RPC,
      // luego se confirma la orden y finalmente se registra la venta completa.
      await this.butacaService.confirmarCompra(funcion.id, this.butacas().map((butaca) => butaca.id));
      await this.ordenService.confirmar(this.ordenId(), montoFinal);
      const productos = this.productosParaCompra().filter((producto) => producto.cantidad > 0);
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
      if (cupon && usuarioId) await this.cuponService.registrarCanje(cupon.id, usuarioId);
      const puntos = this.userId()
        ? await this.perfilService.procesarPuntosCompra(this.userId()!, montoFinal, puntosCanjeados, creditoUsado)
        : null;
      const compra: CompraModel = {
        id: this.ordenId(),
        qr: this.qrToken(),
        funcion,
        peliculaTitulo: this.peliculaTitulo(),
        esPreventa: this.esPreventa(),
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

  // Reglas de negocio de un cupón: debe estar activo, dentro del rango de fechas,
  // no haber superado su límite de usos, cumplir la edad mínima (si aplica) y,
  // si es de "primera_compra", que el usuario no tenga ventas previas.
  private async validarCupon(cupon: CuponModel, usuarioId: string): Promise<void> {
    if (!cupon.activo) throw new Error('Este cupón no está activo.');
    const hoy = new Date();
    const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    if (cupon.fecha_inicio && fechaHoy < cupon.fecha_inicio) throw new Error('Este cupón todavía no está vigente.');
    if (cupon.fecha_fin && fechaHoy > cupon.fecha_fin) throw new Error('Este cupón ya venció.');
    if (cupon.usos_maximos !== null && await this.cuponService.contarCanjes(cupon.id) >= cupon.usos_maximos) {
      throw new Error('Este cupón alcanzó su límite de canjes.');
    }

    const usuario = this.auth.currentUser() ?? await this.auth.getUser();
    const metadata = usuario?.user_metadata?.['perfil'] ?? usuario?.user_metadata ?? {};
    const nacimiento = typeof metadata['fecha_nacimiento'] === 'string' ? metadata['fecha_nacimiento'] : '';
    const edadMinima = cupon.edad_minima ?? (cupon.tipo === 'mayor_50' ? 50 : null);
    if (edadMinima !== null) {
      const edad = this.calcularEdad(nacimiento);
      if (edad === null || edad < edadMinima) throw new Error(`Este cupón requiere tener al menos ${edadMinima} años.`);
    }
    if (cupon.tipo === 'primera_compra' && await this.cuponService.tieneComprasPrevias(usuarioId)) {
      throw new Error('Este cupón solo es válido para la primera compra.');
    }
  }

  // Calcula la edad en años completos a partir de una fecha 'YYYY-MM-DD',
  // restando 1 si todavía no pasó el cumpleaños de este año.
  private calcularEdad(fechaNacimiento: string): number | null {
    const partes = fechaNacimiento.split('-').map(Number);
    if (partes.length !== 3 || partes.some(Number.isNaN)) return null;
    const [anio, mes, dia] = partes;
    const hoy = new Date();
    let edad = hoy.getFullYear() - anio;
    if (hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia)) edad--;
    return edad >= 0 ? edad : null;
  }
}
